import { systemText, type AgentDefinition } from './definitions.ts'
import type { ModelMessage, ModelRequest } from './model-types.ts'

export type StoredMessage = { role: string; content: unknown; context: unknown }

export const UNTRUSTED_OPEN = '<untrusted source="member-context">'
export const UNTRUSTED_CLOSE = '</untrusted>'

const textOf = (content: unknown) =>
  (Array.isArray(content) ? content : [])
    .flatMap((part) => (part && typeof part === 'object' && part.type === 'text' && typeof part.text === 'string' ? [part.text] : []))
    .join('\n')

// `<` is escaped, so no context value can close the marker early.
const untrusted = (context: unknown) => `${UNTRUSTED_OPEN}${JSON.stringify(context).replaceAll('<', '\\u003c')}${UNTRUSTED_CLOSE}`

// The system text depends on the definition alone. Everything that changes travels as messages.
export function buildRequest(agent: AgentDefinition, stored: StoredMessage[]): ModelRequest {
  const messages = stored.flatMap((m): ModelMessage[] => {
    if (m.role !== 'user' && m.role !== 'assistant') return []
    const text = textOf(m.content)
    return [{ role: m.role, content: m.role === 'user' && m.context ? `${text}\n\n${untrusted(m.context)}` : text }]
  })
  return { system: systemText(agent), messages }
}
