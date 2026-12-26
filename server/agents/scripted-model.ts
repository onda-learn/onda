import { LAST_STEP, ModelError, type ModelReply, type ModelRequest } from './model-types.ts'

// A model for tests and local development. The last member message may hold a JSON script:
//   reply | parts[] + pauseMs   what it says, whole or in parts with a pause between them
//   failTimes                   fail this many calls with the same message, then reply
//   tools[], endless            call these tools, one per model call, then reply; with `endless`, call them in turn until the request says it is the last step
//   inputTokens, outputTokens, cachedInputTokens   counts to report
export type Script = {
  reply?: string
  parts?: string[]
  pauseMs?: number
  failTimes?: number
  tools?: { name: string; input?: unknown }[]
  endless?: boolean
  inputTokens?: number
  outputTokens?: number
  cachedInputTokens?: number
}

const calls = new Map<string, number>()

const asked = (request: ModelRequest) => request.messages.findLastIndex((m) => m.role === 'user')

function scriptOf(request: ModelRequest): { key: string; script: Script } {
  // The last-step notice can end the member's message. It is not theirs.
  const last = (request.messages[asked(request)]?.content ?? '').replace(LAST_STEP, '')
  const key = last.split('<untrusted ')[0]!.trim()
  try {
    const parsed: unknown = JSON.parse(key)
    return { key, script: parsed && typeof parsed === 'object' ? (parsed as Script) : {} }
  } catch {
    return { key, script: {} }
  }
}

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve()
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', done, { once: true })
  })

export async function callScripted(
  request: ModelRequest,
  opts: { maxOutputTokens: number; signal: AbortSignal; onText?: (text: string) => void },
): Promise<ModelReply> {
  const startedAt = new Date()
  const { key, script } = scriptOf(request)
  const seen = calls.get(key) ?? 0
  calls.set(key, seen + 1)
  if (seen < (script.failTimes ?? 0)) throw new ModelError('model_error', true)

  const inputTokens =
    script.inputTokens ?? Math.ceil(request.messages.reduce((n, m) => n + m.content.length, request.system.length) / 4)
  // Each scripted call is one tool result after the member's message, so a retry resumes at the right call.
  const answered = request.messages
    .slice(asked(request) + 1)
    .filter((m) => m.role === 'tool' && m.toolCallId.startsWith('scripted-')).length
  const next =
    script.tools &&
    !request.messages.at(-1)?.content.endsWith(LAST_STEP) &&
    (script.endless || answered < script.tools.length)
      ? script.tools[answered % script.tools.length]
      : undefined
  if (next) {
    return {
      text: '',
      toolCalls: [{ id: `scripted-${answered}`, name: next.name, input: next.input ?? {} }],
      model: 'scripted',
      finish: 'stop',
      inputTokens,
      outputTokens: 1,
      cachedInputTokens: 0,
      startedAt,
      firstTokenAt: null,
      endedAt: new Date(),
    }
  }

  const parts = script.parts ?? [script.reply ?? 'Scripted reply.']
  let text = ''
  let firstTokenAt: Date | null = null
  let finish: ModelReply['finish'] = 'stop'
  for (const [i, part] of parts.entries()) {
    if (i > 0) await pause(script.pauseMs ?? 0, opts.signal)
    if (opts.signal.aborted) {
      finish = 'stopped'
      break
    }
    text += part
    firstTokenAt ??= new Date()
    opts.onText?.(part)
  }

  let outputTokens = script.outputTokens ?? Math.ceil(text.length / 4)
  if (finish === 'stop' && outputTokens > opts.maxOutputTokens) {
    finish = 'length'
    outputTokens = opts.maxOutputTokens
    text = text.slice(0, opts.maxOutputTokens * 4)
  }
  return {
    text,
    toolCalls: [],
    model: 'scripted',
    finish,
    inputTokens,
    outputTokens,
    cachedInputTokens: script.cachedInputTokens ?? 0,
    startedAt,
    firstTokenAt,
    endedAt: new Date(),
  }
}
