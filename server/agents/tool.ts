import type postgres from 'postgres'
import { z } from 'zod'
import type { ModelTool } from './model-types.ts'
import { asMember, type Db } from './member-sql.ts'

// The one way to register a tool (ADR-0004 decision 5). A call passes these checks in order: arguments, the
// member's rights, limits, the body, then the result. The member comes from the run, never from the model.
export type Member = { id: string; isAdmin: boolean }
export type Level = 'read' | 'write' | 'approve'

// The lesson of the run's conversation, and the `context` of the learner's latest message. A tool never takes the lesson from the model.
export type Conversation = { lessonId: string | null; context: Record<string, unknown> | null }

// What a body may use: the member, the agent's skills, the conversation, and a Postgres transaction that acts as the member.
// It never holds the worker's own connection.
// `recordImageCall` is how a tool that calls the image model has the call stored as a step of the run (ADR-0036 decision 7).
export type ImageStep = { model: string; startedAt: Date; endedAt: Date }
export type BodyContext = {
  member: Member
  agent: { skills: readonly string[]; skillsDir?: string }
  conversation: Conversation
  db: <T>(fn: (tx: Db) => Promise<T>) => Promise<T>
  recordImageCall: (step: ImageStep) => void
}

// Only defineTool adds the brand, so a hand-built object is not a Tool. The symbol is not exported.
declare const factory: unique symbol

export type Tool<S extends z.ZodType = z.ZodType> = {
  readonly [factory]: true
  key: string
  description: string
  level: 'read' | 'write'
  schema: S
  // Which members may use the tool. The model never sees it otherwise.
  allow: (member: Member) => boolean
  // At most this many calls in one run.
  maxCalls?: number
  // Steps a call records besides its own, such as a call to the image model.
  extraSteps?: number
  // A result may hold more than MAX_RESULT_CHARS when the tool says why.
  maxResultChars?: number
  run: (args: z.output<S>, ctx: BodyContext) => Promise<unknown>
}

// A refusal the body raises on purpose: the model gets its code and text, nothing else.
export class ToolError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

export function defineTool<S extends z.ZodType>(
  spec: Omit<Tool<S>, 'level' | typeof factory> & { level: Level },
): Tool<S> {
  // An approve tool needs the approval flow of ADR-0006, which does not exist yet.
  if (spec.level === 'approve')
    throw new Error(`tool ${spec.key}: a tool of level approve cannot be registered before the approval flow exists`)
  return { ...spec, level: spec.level } as Tool<S>
}

export const modelTool = (tool: Tool): ModelTool => {
  const inputSchema: Record<string, unknown> = z.toJSONSchema(tool.schema, { target: 'draft-7' })
  delete inputSchema.$schema
  return { name: tool.key, description: tool.description, inputSchema }
}

export type RunToolContext = {
  sql: postgres.Sql
  member: Member
  agent: BodyContext['agent']
  conversation: Conversation
  // The skills loaded in the conversation, and for each gated tool the skills that name it.
  loaded: ReadonlySet<string>
  gates: ReadonlyMap<string, string[]>
  // Earlier calls of this tool in the run. Only read when the tool has a limit.
  calls: number
  // Where the image calls of this tool call are collected, for the run to store.
  imageSteps?: ImageStep[]
}

export type ToolOutcome = { ok: true; value: unknown } | { ok: false; code: string; message: string }

const refuse = (code: string, message: string): ToolOutcome => ({ ok: false, code, message })

// A stored result holds at most this many characters.
export const MAX_RESULT_CHARS = 8000

export async function runTool(tool: Tool, input: unknown, ctx: RunToolContext): Promise<ToolOutcome> {
  const args = tool.schema.safeParse(input)
  if (!args.success) return refuse('invalid_arguments', 'The arguments do not match the tool. Check its input schema.')
  if (!tool.allow(ctx.member)) return refuse('not_allowed', 'You may not use this tool.')
  const naming = ctx.gates.get(tool.key)
  if (naming && !naming.some((skill) => ctx.loaded.has(skill)))
    return refuse('skill_not_loaded', `Load the skill "${naming[0]}" with load_skill before you use this tool.`)
  if (tool.maxCalls !== undefined && ctx.calls >= tool.maxCalls)
    return refuse('tool_limit', 'This tool has been called too many times in this run.')

  let value: unknown
  try {
    value = await tool.run(args.data, {
      member: ctx.member,
      agent: ctx.agent,
      conversation: ctx.conversation,
      db: (fn) => asMember(ctx.sql, ctx.member.id, tool.level === 'read', fn),
      recordImageCall: (step) => void ctx.imageSteps?.push(step),
    })
  } catch (error) {
    if (error instanceof ToolError) return refuse(error.code, error.message)
    // A code only: an error message can hold row data.
    console.error(`tool failed key=${tool.key} error=${error instanceof Error ? error.name : 'unknown'}`)
    return refuse('tool_failed', 'The tool failed. Try again or answer without it.')
  }
  const json = JSON.stringify(value)
  if (json === undefined || json.length > (tool.maxResultChars ?? MAX_RESULT_CHARS))
    return refuse('tool_result_invalid', 'The tool result cannot be used.')
  return { ok: true, value }
}
