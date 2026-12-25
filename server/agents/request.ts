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

// A run sends the last 20 messages. The window starts at a learner message, so it never opens inside a tool exchange;
// a turn longer than the window starts at its own learner message. Older messages reach the model only as memories and journal (ADR-0027).
export const WINDOW = 20
export function windowOf<T extends StoredMessage>(stored: T[]) {
  if (stored.length <= WINDOW) return stored
  const from = stored.findIndex((m, i) => i >= stored.length - WINDOW && m.role === 'user')
  return stored.slice(
    from >= 0
      ? from
      : Math.max(
          stored.findLastIndex((m) => m.role === 'user'),
          0,
        ),
  )
}

// Onda's own pages change with each release, and a model that sees an old lookup answers from it and does not look again.
// So the calls that read them, and their results, are sent only in the turn that made them (ADR-0025). A turn is one run:
// an opening line adds no message of the learner. The gate reads the same messages, so a later turn loads the skill again.
const isPageLookup = (part: Record<string, unknown>) =>
  part.toolName === 'list_pages' ||
  part.toolName === 'read_page' ||
  (part.toolName === 'load_skill' && (part.input as { name?: unknown } | undefined)?.name === 'about-onda')
export function withoutPastLookups<T extends StoredMessage>(stored: T[]): T[] {
  const run = stored.at(-1)?.run_id
  // By call id, so a result goes with its call whatever it holds.
  const ids = new Set(
    stored
      .filter((m) => m.run_id !== run)
      .flatMap((m) => partsOf(m.content))
      .filter(isPageLookup)
      .map((p) => p.toolCallId),
  )
  if (ids.size === 0) return stored
  return stored.flatMap((m) => {
    const parts = partsOf(m.content)
    if (m.run_id === run || !parts.some((p) => ids.has(p.toolCallId))) return [m]
    const content = parts.filter((p) => !ids.has(p.toolCallId))
    return content.length > 0 ? [{ ...m, content }] : []
  })
}

// The learner's memories, journal and removed memories go at the end of their latest message, so the older messages stay as they were. A learner with none adds nothing.
export function buildRequest(
  agent: AgentDefinition,
  stored: StoredMessage[],
  tools: ModelTool[] = [],
  memories: Memory[] = [],
  journal?: Journal,
  removed: string[] = [],
): ModelRequest {
  const messages = withoutPastLookups(windowOf(stored)).flatMap((m): ModelMessage[] => {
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
