import { z } from 'zod'
import type { AgentDefinition } from './definitions.ts'
import { readSkill } from './skills.ts'
import { defineTool, ToolError, type Tool } from './tool.ts'

// Every tool of every agent. An agent lists the keys it may use.
export const LOAD_SKILL = 'load_skill'

// Returns the body of one skill the agent lists. The body enters the conversation as this tool's result (ADR-0024 decision 11).
const loadSkill = defineTool({
  key: LOAD_SKILL,
  description: 'Load one skill by name. Its instructions come back as the result. Use a name from the skill list.',
  level: 'read',
  schema: z.strictObject({ name: z.string().max(64) }),
  allow: () => true,
  run: async ({ name }, { agent }) => {
    if (!agent.skills.includes(name)) throw new ToolError('skill_not_listed', 'No skill with that name is listed for you.')
    return { skill: name, instructions: readSkill(name, agent.skillsDir).body }
  },
})

// RLS decides what the member may read: a draft, a deleted lesson and a lesson of a suspended member all come back as not found.
const getLesson = defineTool({
  key: 'get_lesson',
  description: 'Read the title, the goal and the content language of one lesson.',
  level: 'read',
  schema: z.strictObject({ lesson_id: z.uuid() }),
  allow: () => true,
  maxCalls: 3,
  run: async ({ lesson_id }, { db }) => {
    const [lesson] = await db((tx) => tx`select title, goal, content_language from public.lessons where id = ${lesson_id}`)
    if (!lesson) throw new ToolError('not_found', 'No lesson with that id is available to you.')
    return lesson
  },
})

export type ToolRegistry = Record<string, Tool>
export const tools: ToolRegistry = Object.fromEntries([loadSkill, getLesson].map((tool) => [tool.key, tool]))

// The agent's tools, and `load_skill` when it lists skills. The list never changes during a run.
export const toolsOf = (agent: AgentDefinition, registry: ToolRegistry = tools): Tool[] =>
  [...agent.tools, ...(agent.skills.length > 0 ? [LOAD_SKILL] : [])].map((key) => {
    const tool = registry[key]
    if (!tool) throw new Error(`agent ${agent.key} lists the unknown tool ${key}`)
    return tool
  })
