import { declinedTopic } from './declined.ts'
import { systemText, type AgentDefinition } from './definitions.ts'
import type { ModelMessage, ModelRequest, ModelTool, ToolCall } from './model-types.ts'

export type StoredMessage = { role: string; content: unknown; context: unknown; run_id?: string }

export const UNTRUSTED_OPEN = '<untrusted source="member-context">'
export const UNTRUSTED_CLOSE = '</untrusted>'

export const textOf = (content: unknown) =>
  (Array.isArray(content) ? content : [])
    .flatMap((part) =>
      part && typeof part === 'object' && part.type === 'text' && typeof part.text === 'string' ? [part.text] : [],
    )
    .join('\n')

// `<` is escaped, so no value can close the marker early.
export const mark = (source: string, value: unknown) =>
  `<untrusted source="${source}">${JSON.stringify(value).replaceAll('<', '\\u003c')}${UNTRUSTED_CLOSE}`

// A marker typed by a member cannot pass for one of Onda's.
const neutralize = (text: string) => text.replace(/<(?=\/?untrusted)/gi, '&lt;')

const partsOf = (content: unknown): Record<string, unknown>[] =>
  Array.isArray(content) ? content.filter((p): p is Record<string, unknown> => !!p && typeof p === 'object') : []

export const callsOf = (content: unknown): ToolCall[] =>
  partsOf(content).flatMap((p) =>
    p.type === 'tool-call' && typeof p.toolCallId === 'string' && typeof p.toolName === 'string'
      ? [{ id: p.toolCallId, name: p.toolName, input: p.input }]
      : [],
  )

// A loaded skill's body is Onda's own text and goes unmarked. The shared rules trust a result that starts with
// `SKILL`, and every other result starts with a marker, so no lesson text can pass for a skill.
const skillBody = (toolName: string, output: { type?: string; value?: unknown }) => {
  const value = output.value as { instructions?: unknown } | null | undefined
  return toolName === 'load_skill' && output.type === 'json' && typeof value?.instructions === 'string'
    ? value.instructions
    : null
}

// The tool results stored in a message, as the model sees them.
const resultsOf = (content: unknown): ModelMessage[] =>
  partsOf(content).flatMap((p): ModelMessage[] => {
    const output = p.output as { type?: string; value?: unknown } | undefined
    if (p.type !== 'tool-result' || typeof p.toolCallId !== 'string' || typeof p.toolName !== 'string' || !output)
      return []
    return [
      {
        role: 'tool',
        content: skillBody(p.toolName, output) ?? mark('tool-result', output.value ?? null),
        toolCallId: p.toolCallId,
        toolName: p.toolName,
        ...(output.type === 'error-json' ? { isError: true } : {}),
      },
    ]
  })

// The one place where a request is made, so every model call passes it. The system text depends on the definition
// alone, and the tool list on the definition and the member. Everything that changes travels as messages, and the
// member's context and each tool result travel marked as untrusted text.
export type Memory = { id: string; text: string }
// The entries of the last 7 days in full, and the day and title of older ones.
export type Journal = {
  recent: { day: string; title: string; body: string }[]
  older: { day: string; title: string }[]
}

// What a run sends of its conversation (ADR-0027). A turn is one run: an opening line adds no message of the learner.
// The current run goes whole. Of an earlier run, the text goes, a loaded skill goes and a write goes: a reply that
// says "noted" with no call would show the model that it can claim a save without making one. No other tool call or
// result goes: a tool reads the current state again, and a model that sees an old reading answers from it.
// `about-onda` goes with its pages, so a later turn loads it again before it reads one (ADR-0025).
// A call and its result are matched by run, call id and tool together, because some servers restart their ids.
// Earlier runs are sent up to BUDGET characters of stored content and context. The start moves in steps of half a
// budget and lands on a learner message, so a provider's prompt cache holds between moves and no history opens on a reply.
export const BUDGET = 32_000
const sizeOf = (m: StoredMessage) =>
  JSON.stringify(m.content).length + (m.context ? JSON.stringify(m.context).length : 0)
export function historyOf<T extends StoredMessage>(stored: T[], writes: ReadonlySet<string> = new Set()): T[] {
  const run = stored.at(-1)?.run_id
  const now = stored.findIndex((m) => m.run_id === run)
  const isTool = (p: Record<string, unknown>) => p.type === 'tool-call' || p.type === 'tool-result'
  const keyOf = (m: T, p: Record<string, unknown>) => `${m.run_id} ${String(p.toolCallId)} ${String(p.toolName)}`
  const kept = new Set(
    stored.slice(0, now).flatMap((m) =>
      partsOf(m.content)
        .filter(
          (p) =>
            p.type === 'tool-call' &&
            (p.toolName === 'load_skill'
              ? (p.input as { name?: unknown } | undefined)?.name !== 'about-onda'
              : writes.has(String(p.toolName))),
        )
        .map((p) => keyOf(m, p)),
    ),
  )
  const past = stored.slice(0, now).flatMap((m) => {
    const parts = partsOf(m.content)
    const content = parts.filter((p) => !isTool(p) || kept.has(keyOf(m, p)))
    return content.length === parts.length ? [m] : content.length > 0 ? [{ ...m, content }] : []
  })
  const sizes = past.map(sizeOf)
  const size = sizes.reduce((a, b) => a + b, 0)
  if (size <= BUDGET) return [...past, ...stored.slice(now)]
  const cut = Math.ceil((size - BUDGET) / (BUDGET / 2)) * (BUDGET / 2)
  let offset = 0
  let from = past.findIndex((m, i) => {
    const here = offset
    offset += sizes[i]!
    return here >= cut && m.role === 'user'
  })
  // One long last turn leaves no learner message after the cut. It still goes when it fits by itself.
  if (from < 0) {
    const last = past.findLastIndex((m) => m.role === 'user')
    if (last >= 0 && sizes.slice(last).reduce((a, b) => a + b, 0) <= BUDGET) from = last
  }
  return [...(from >= 0 ? past.slice(from) : []), ...stored.slice(now)]
}

// The learner's memories, journal and removed memories go at the end of their latest message, so the older messages stay as they were. A learner with none adds nothing.
export function buildRequest(
  agent: AgentDefinition,
  stored: StoredMessage[],
  tools: ModelTool[] = [],
  memories: Memory[] = [],
  journal?: Journal,
  removed: string[] = [],
  writes?: ReadonlySet<string>,
): ModelRequest {
  const messages = historyOf(stored, writes).flatMap((m): ModelMessage[] => {
    if (m.role === 'tool') return resultsOf(m.content)
    if (m.role !== 'user' && m.role !== 'assistant') return []
    const text = textOf(m.content)
    if (m.role === 'assistant') {
      const toolCalls = callsOf(m.content)
      // The model learns that the turn was declined, and never sees the words of a fixed reply.
      const declined = declinedTopic(m.content)
      return [
        {
          role: 'assistant',
          content: declined ? `I declined the previous message (${declined}) and did not answer it.` : text,
          ...(toolCalls.length > 0 ? { toolCalls } : {}),
        },
      ]
    }
    const typed = neutralize(text)
    return [{ role: 'user', content: m.context ? `${typed}\n\n${mark('member-context', m.context)}` : typed }]
  })
  const last = messages.findLastIndex((m) => m.role === 'user')
  const marks = [
    ...(memories.length > 0 ? [mark('memories', memories)] : []),
    ...(journal && journal.recent.length + journal.older.length > 0 ? [mark('journal', journal)] : []),
    ...(removed.length > 0 ? [mark('removed-memories', removed)] : []),
  ]
  if (marks.length > 0 && last >= 0)
    messages[last] = { ...messages[last]!, content: [messages[last]!.content, ...marks].join('\n\n') }
  return { system: systemText(agent), messages, ...(tools.length > 0 ? { tools } : {}) }
}
