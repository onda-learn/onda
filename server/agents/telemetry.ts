import { createHash } from 'node:crypto'
import type postgres from 'postgres'
import type { ModelReply, ModelRequest, ToolCall } from './model-types.ts'
import { LOAD_SKILL } from './tools.ts'

// Sends finished steps to the operator's OpenTelemetry endpoint, one span for each step row (ADR-0021). Off with no
// endpoint. An export never delays or fails a run: nobody awaits it, and a failed one is dropped.
type Env = Record<string, string | undefined>

const TIMEOUT_MS = 5000
// OTLP numbers: https://opentelemetry.io/docs/specs/otlp/
const KIND_INTERNAL = 1
const KIND_CLIENT = 3
const STATUS_ERROR = 2

export type StepRow = {
  id: string
  run_id: string | null
  kind: string
  key: string | null
  model_class: string | null
  model: string | null
  input_tokens: number | null
  output_tokens: number | null
  cached_input_tokens: number | null
  verdict: string | null
  error_code: string | null
  started_at: Date
  first_token_at: Date | null
  ended_at: Date
  agent_key?: string
  conversation_id?: string
}

// The text of one step. It leaves only when `ONDA_TELEMETRY_CONTENT` is `true`.
export type StepContent =
  | { request: ModelRequest; reply: Pick<ModelReply, 'text' | 'toolCalls' | 'finish'> | null }
  | { call: ToolCall; result: unknown }

export const contentAllowed = (env: Env = process.env) => env.ONDA_TELEMETRY_CONTENT?.trim() === 'true'

// The tool whose result is the member's name. A span never carries it, also when text is allowed (ADR-0021 decision 10).
const NAME_TOOL = 'get_learner'
const WITHHELD = '[withheld: member name]'

const callPart = (c: ToolCall) => ({ type: 'tool_call', id: c.id, name: c.name, arguments: c.input })
const textPart = (content: string) => ({ type: 'text', content })

function contentAttributes(content: StepContent): Record<string, unknown> {
  if ('call' in content)
    return {
      'gen_ai.tool.call.arguments': JSON.stringify(content.call.input),
      'gen_ai.tool.call.result': JSON.stringify(content.call.name === NAME_TOOL ? WITHHELD : content.result),
    }
  const { request, reply } = content
  return {
    'gen_ai.system_instructions': JSON.stringify([textPart(request.system)]),
    'gen_ai.input.messages': JSON.stringify(
      request.messages.map((m) => ({
        role: m.role,
        parts:
          m.role === 'tool'
            ? [
                {
                  type: 'tool_call_response',
                  id: m.toolCallId,
                  response: m.toolName === NAME_TOOL ? WITHHELD : m.content,
                },
              ]
            : [
                ...(m.content ? [textPart(m.content)] : []),
                ...(m.role === 'assistant' ? (m.toolCalls ?? []).map(callPart) : []),
              ],
      })),
    ),
    ...(reply && {
      'gen_ai.output.messages': JSON.stringify([
        {
          role: 'assistant',
          parts: [...(reply.text ? [textPart(reply.text)] : []), ...reply.toolCalls.map(callPart)],
          finish_reason: reply.toolCalls.length > 0 ? 'tool_call' : reply.finish,
        },
      ]),
    }),
  }
}

const nanos = (at: Date) => `${at.getTime()}000000`
type Value = { stringValue: string } | { intValue: string } | { doubleValue: number }
const attribute = (key: string, value: unknown): { key: string; value: Value } => ({
  key,
  value:
    typeof value === 'number'
      ? { intValue: String(value) }
      : typeof value === 'object'
        ? (value as Value)
        : { stringValue: String(value) },
})

export function spanOf(step: StepRow, content?: StepContent) {
  // An image step stores the whole setting; a platform prices by the model id alone.
  const model = step.model?.replace(/^openai-compatible(-chat)?:/, '')
  const tool = step.kind === 'skill_load' ? LOAD_SKILL : step.key
  const isCall = step.kind === 'model_call'
  const operation = isCall
    ? step.model_class === 'image'
      ? 'generate_content'
      : 'chat'
    : step.kind === 'term_check'
      ? null
      : 'execute_tool'
  const attributes: Record<string, unknown> = {
    'gen_ai.operation.name': operation,
    'gen_ai.agent.name': step.agent_key,
    'gen_ai.conversation.id': step.conversation_id,
    'gen_ai.provider.name': isCall ? 'openai-compatible' : null,
    'gen_ai.response.model': model,
    'gen_ai.response.time_to_first_chunk': step.first_token_at && {
      doubleValue: (step.first_token_at.getTime() - step.started_at.getTime()) / 1000,
    },
    'gen_ai.usage.input_tokens': step.input_tokens,
    'gen_ai.usage.output_tokens': step.output_tokens,
    'gen_ai.usage.cache_read.input_tokens': step.cached_input_tokens,
    'gen_ai.tool.name': tool,
    'error.type': step.error_code,
    'onda.run.id': step.run_id,
    'onda.step.id': step.id,
    'onda.model_class': step.model_class,
    'onda.skill': step.kind === 'skill_load' ? step.key : null,
    'onda.guardrail.verdict': step.verdict,
    ...(content && contentAttributes(content)),
  }
  return {
    // The run id is the trace id, so a retry in another process joins the same trace. A tidy-up call is a trace of its own.
    traceId: (step.run_id ?? step.id).replaceAll('-', ''),
    spanId: createHash('sha256').update(step.id).digest('hex').slice(0, 16),
    name: operation ? `${operation} ${isCall ? model : tool}` : step.kind,
    kind: isCall ? KIND_CLIENT : KIND_INTERNAL,
    startTimeUnixNano: nanos(step.started_at),
    endTimeUnixNano: nanos(step.ended_at),
    attributes: Object.entries(attributes)
      .filter(([, value]) => value !== null && value !== undefined)
      .map(([key, value]) => attribute(key, value)),
    ...(step.error_code && { status: { code: STATUS_ERROR, message: step.error_code } }),
  }
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

// `key=value,key=value`. Only the first `=` splits, so a base64 value keeps its padding.
export const headersOf = (value: string | undefined) =>
  Object.fromEntries(
    (value ?? '').split(',').flatMap((pair) => {
      const at = pair.indexOf('=')
      return at > 0 ? [[pair.slice(0, at).trim(), decode(pair.slice(at + 1).trim())]] : []
    }),
  )

const pending = new Set<Promise<void>>()
let failing = false

function send(spans: () => Promise<ReturnType<typeof spanOf>[]>, env: Env) {
  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim()
  if (!endpoint) return
  const work = (async () => {
    try {
      const body = JSON.stringify({
        resourceSpans: [
          {
            resource: { attributes: [attribute('service.name', 'onda')] },
            scopeSpans: [{ scope: { name: 'onda.agents' }, spans: await spans() }],
          },
        ],
      })
      const response = await fetch(`${endpoint.replace(/\/+$/, '')}/v1/traces`, {
        method: 'POST',
        headers: { ...headersOf(env.OTEL_EXPORTER_OTLP_HEADERS), 'content-type': 'application/json' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      await response.body?.cancel()
      if (!response.ok) throw Object.assign(new Error(), { name: `http_${response.status}` })
      failing = false
    } catch (error) {
      // One line until an export works again. Never the message: it can hold a header value, which is a secret.
      if (!failing) console.error(`telemetry export failed error=${error instanceof Error ? error.name : 'unknown'}`)
      failing = true
    }
  })()
  pending.add(work)
  void work.finally(() => pending.delete(work))
}

// Exports the stored steps of a run between two positions. The end is explicit: a slow query must not pick up a later step. `content` belongs to the step at `content.at`.
export function exportRunSteps(
  sql: postgres.Sql,
  runId: string,
  from: number,
  to: number,
  content?: StepContent & { at: number },
  env: Env = process.env,
) {
  send(async () => {
    const rows = await sql<(StepRow & { position: number })[]>`
      select s.*, r.agent_key, r.conversation_id from public.agent_run_steps s join public.agent_runs r on r.id = s.run_id
      where s.run_id = ${runId} and s.position between ${from} and ${to} order by s.position`
    return rows.map((row) => spanOf(row, content?.at === row.position && contentAllowed(env) ? content : undefined))
  }, env)
}

// Exports one stored step that has no run (ADR-0034).
export function exportStep(step: StepRow, content: StepContent, env: Env = process.env) {
  send(async () => [spanOf(step, contentAllowed(env) ? content : undefined)], env)
}

// Waits for the exports in flight, at most their own time limit. The worker calls it before it exits.
export const flushTelemetry = async () => void (await Promise.allSettled(pending))
