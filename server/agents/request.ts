import { declinedTopic } from './declined.ts'
import { systemText, type AgentDefinition } from './definitions.ts'
import type { ModelMessage, ModelRequest, ModelTool, ToolCall } from './model-types.ts'

export type StoredMessage = { role: string; content: unknown; context: unknown }

export const UNTRUSTED_OPEN = '<untrusted source="member-context">'
export const UNTRUSTED_CLOSE = '</untrusted>'

export const textOf = (content: unknown) =>
  (Array.isArray(content) ? content : [])
    .flatMap((part) => (part && typeof part === 'object' && part.type === 'text' && typeof part.text === 'string' ? [part.text] : []))
    .join('\n')

// `<` is escaped, so no value can close the marker early.
const mark = (source: string, value: unknown) => `<untrusted source="${source}">${JSON.stringify(value).replaceAll('<', '\\u003c')}${UNTRUSTED_CLOSE}`

// A marker typed by a member cannot pass for one of Onda's.
const neutralize = (text: string) => text.replace(/<(?=\/?untrusted)/gi, '&lt;')

const partsOf = (content: unknown): Record<string, unknown>[] => (Array.isArray(content) ? content.filter((p): p is Record<string, unknown> => !!p && typeof p === 'object') : [])

export const callsOf = (content: unknown): ToolCall[] =>
  partsOf(content).flatMap((p) => (p.type === 'tool-call' && typeof p.toolCallId === 'string' && typeof p.toolName === 'string' ? [{ id: p.toolCallId, name: p.toolName, input: p.input }] : []))

// A loaded skill's body is Onda's own text and goes unmarked. The shared rules trust a result that starts with
// `SKILL`, and every other result starts with a marker, so no lesson text can pass for a skill.
const skillBody = (toolName: string, output: { type?: string; value?: unknown }) => {
  const value = output.value as { instructions?: unknown } | null | undefined
  return toolName === 'load_skill' && output.type === 'json' && typeof value?.instructions === 'string' ? value.instructions : null
}

// The tool results stored in a message, as the model sees them.
const resultsOf = (content: unknown): ModelMessage[] =>
  partsOf(content).flatMap((p): ModelMessage[] => {
    const output = p.output as { type?: string; value?: unknown } | undefined
    if (p.type !== 'tool-result' || typeof p.toolCallId !== 'string' || typeof p.toolName !== 'string' || !output) return []
    return [{ role: 'tool', content: skillBody(p.toolName, output) ?? mark('tool-result', output.value ?? null), toolCallId: p.toolCallId, toolName: p.toolName, ...(output.type === 'error-json' ? { isError: true } : {}) }]
  })

// The one place where a request is made, so every model call passes it. The system text depends on the definition
// alone, and the tool list on the definition and the member. Everything that changes travels as messages, and the
// member's context and each tool result travel marked as untrusted text.
export type Memory = { id: string; text: string }

// The learner's memories go at the end of their latest message, so the older messages stay as they were. A learner with none adds nothing.
export function buildRequest(agent: AgentDefinition, stored: StoredMessage[], tools: ModelTool[] = [], memories: Memory[] = []): ModelRequest {
  const messages = stored.flatMap((m): ModelMessage[] => {
    if (m.role === 'tool') return resultsOf(m.content)
    if (m.role !== 'user' && m.role !== 'assistant') return []
    const text = textOf(m.content)
    if (m.role === 'assistant') {
      const toolCalls = callsOf(m.content)
      // The model learns that the turn was declined, and never sees the words of a fixed reply.
      const declined = declinedTopic(m.content)
      return [{ role: 'assistant', content: declined ? `I declined the previous message (${declined}) and did not answer it.` : text, ...(toolCalls.length > 0 ? { toolCalls } : {}) }]
    }
    const typed = neutralize(text)
    return [{ role: 'user', content: m.context ? `${typed}\n\n${mark('member-context', m.context)}` : typed }]
  })
  const last = messages.findLastIndex((m) => m.role === 'user')
  if (memories.length > 0 && last >= 0) messages[last] = { ...messages[last]!, content: `${messages[last]!.content}\n\n${mark('memories', memories)}` }
  return { system: systemText(agent), messages, ...(tools.length > 0 ? { tools } : {}) }
}
