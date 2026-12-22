export type ModelMessage = { role: 'user' | 'assistant'; content: string }
export type ModelRequest = { system: string; messages: ModelMessage[] }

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

