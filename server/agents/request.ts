import { systemText, type AgentDefinition } from './definitions.ts'
import type { ModelMessage, ModelRequest, ModelTool, ToolCall } from './model-types.ts'

export type StoredMessage = { role: string; content: unknown; context: unknown }

export const UNTRUSTED_OPEN = '<untrusted source="member-context">'
export const UNTRUSTED_CLOSE = '</untrusted>'

const textOf = (content: unknown) =>
  (Array.isArray(content) ? content : [])
    .flatMap((part) => (part && typeof part === 'object' && part.type === 'text' && typeof part.text === 'string' ? [part.text] : []))
    .join('\n')

// `<` is escaped, so no context value can close the marker early.
const untrusted = (context: unknown) => `${UNTRUSTED_OPEN}${JSON.stringify(context).replaceAll('<', '\\u003c')}${UNTRUSTED_CLOSE}`

const partsOf = (content: unknown): Record<string, unknown>[] => (Array.isArray(content) ? content.filter((p): p is Record<string, unknown> => !!p && typeof p === 'object') : [])

export const callsOf = (content: unknown): ToolCall[] =>
  partsOf(content).flatMap((p) => (p.type === 'tool-call' && typeof p.toolCallId === 'string' && typeof p.toolName === 'string' ? [{ id: p.toolCallId, name: p.toolName, input: p.input }] : []))

// A loaded skill is a JSON string of its body, and the gateway sends a string as plain text. The shared rules trust a
// result that starts with `SKILL`, and every other tool result is an object, so no lesson text can pass for a skill.
const skillBody = (toolName: string, output: { type?: string; value?: unknown }) => {
  const value = output.value as { instructions?: unknown } | null | undefined
  return toolName === 'load_skill' && output.type === 'json' && typeof value?.instructions === 'string' ? JSON.stringify(value.instructions) : null
}

// The tool results stored in a message, as the model sees them.
const resultsOf = (content: unknown): ModelMessage[] =>
  partsOf(content).flatMap((p): ModelMessage[] => {
    const output = p.output as { type?: string; value?: unknown } | undefined
    if (p.type !== 'tool-result' || typeof p.toolCallId !== 'string' || typeof p.toolName !== 'string' || !output) return []
    return [{ role: 'tool', content: skillBody(p.toolName, output) ?? JSON.stringify(output.value ?? null), toolCallId: p.toolCallId, toolName: p.toolName, ...(output.type === 'error-json' ? { isError: true } : {}) }]
  })

// The system text depends on the definition alone, and the tool list on the definition and the member. Everything
// that changes travels as messages.
export function buildRequest(agent: AgentDefinition, stored: StoredMessage[], tools: ModelTool[] = []): ModelRequest {
  const messages = stored.flatMap((m): ModelMessage[] => {
    if (m.role === 'tool') return resultsOf(m.content)
    if (m.role !== 'user' && m.role !== 'assistant') return []
    const text = textOf(m.content)
    if (m.role === 'assistant') {
      const toolCalls = callsOf(m.content)
      return [{ role: 'assistant', content: text, ...(toolCalls.length > 0 ? { toolCalls } : {}) }]
    }
    return [{ role: 'user', content: m.context ? `${text}\n\n${untrusted(m.context)}` : text }]
  })
  return { system: systemText(agent), messages, ...(tools.length > 0 ? { tools } : {}) }
}
