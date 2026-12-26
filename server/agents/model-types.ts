export type ToolCall = { id: string; name: string; input: unknown }

// Text stays a string in every message. A tool result's `content` is its value as JSON inside an untrusted marker, or a skill's body.
export type ModelMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; content: string; toolCallId: string; toolName: string; isError?: boolean }

// The model gets each tool's name, description and JSON Schema, and never a function to run: Onda runs the call.
export type ModelTool = { name: string; description: string; inputSchema: Record<string, unknown> }
export type ModelRequest = { system: string; messages: ModelMessage[]; tools?: ModelTool[] }

// What the model reads when its run has one step left.
export const LAST_STEP =
  '[Onda, not the member] This is the last step of this turn. A tool call now ends the turn with no reply. Reply to the member now, in the language of their last message, from what you have. If that is not enough, say what is missing.'

// A code and nothing else: an error message never holds text a member wrote.
export class ModelError extends Error {
  code: string
  retryable: boolean
  constructor(code: string, retryable: boolean) {
    super(code)
    this.code = code
    this.retryable = retryable
  }
}

export type ModelReply = {
  text: string
  // The calls the model asked for, none unless it finished with `stop`.
  toolCalls: ToolCall[]
  model: string
  // `length`: the output limit cut the reply. `stopped`: the signal aborted it.
  finish: 'stop' | 'length' | 'stopped'
  inputTokens: number
  outputTokens: number
  cachedInputTokens: number
  startedAt: Date
  firstTokenAt: Date | null
  endedAt: Date
}

// The result of a tool call that had no step left. It is stored, so it says only what stays true in a later turn.
export const NOT_RUN = 'Not run: this turn had no step left. Nothing was changed.'
