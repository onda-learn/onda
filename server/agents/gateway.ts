import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { APICallError, streamText } from 'ai'
import { callScripted } from './scripted-model.ts'
import { ModelError, type ModelReply, type ModelRequest } from './model-types.ts'

// The only way to call a model, and the only file that may import an AI package (lint enforces it).
// Settings are environment variables. Code names a class; settings map the class to a model
// (ADR-0008, ADR-0023). Agents never name a model.

export const modelClasses = ['light', 'dialogue', 'tool-heavy', 'reasoning'] as const
export type ModelClass = (typeof modelClasses)[number]

const settingName: Record<ModelClass, string> = {
  light: 'ONDA_MODEL_LIGHT',
  dialogue: 'ONDA_MODEL_DIALOGUE',
  'tool-heavy': 'ONDA_MODEL_TOOL_HEAVY',
  reasoning: 'ONDA_MODEL_REASONING',
}

type Env = Record<string, string | undefined>

// The scripted model never runs in production.
const scriptedAllowed = (env: Env) => env.NODE_ENV === 'test' || env.NODE_ENV === 'development'

function setting(cls: ModelClass, env: Env): string | undefined {
  const value = env[settingName[cls]]?.trim()
  return value && (value !== 'scripted' || scriptedAllowed(env)) ? value : undefined
}

// An unset class takes the model of the next stronger one. Work never moves to a weaker class.
export function resolveModel(cls: ModelClass, env: Env = process.env): string {
  for (const stronger of modelClasses.slice(modelClasses.indexOf(cls))) {
    const value = setting(stronger, env)
    if (value) return value
  }
  throw new ModelError('no_model', false)
}

// True when a conversation can run: the dialogue class resolves.
export function isModelConfigured(env: Env = process.env): boolean {
  try {
    resolveModel('dialogue', env)
    return true
  } catch {
    return false
  }
}

// The silence that ends a call: no byte from the provider for this long, before or during the reply.
const IDLE_MS = 60_000

export type CallOptions = { modelClass: ModelClass; maxOutputTokens: number; signal: AbortSignal; onText?: (text: string) => void; idleMs?: number; env?: Env }

// A code and nothing else: provider text can hold the prompt, the reply or a key. A refused request is
// not retried; an outage, a timeout or a rate limit is.
const refusals: Record<number, string> = { 401: 'model_unauthorized', 403: 'model_unauthorized', 404: 'model_not_found' }

function toModelError(error: unknown): ModelError {
  if (error instanceof ModelError) return error
  if (!APICallError.isInstance(error)) return new ModelError('model_error', true)
  const status = error.statusCode ?? 0
  if (status === 429) return new ModelError('model_rate_limited', true)
  if (status >= 400 && status < 500 && status !== 408) return new ModelError(refusals[status] ?? 'model_bad_request', false)
  return new ModelError('model_unavailable', true)
}

export async function callModel(request: ModelRequest, opts: CallOptions): Promise<ModelReply> {
  const env = opts.env ?? process.env
  const model = resolveModel(opts.modelClass, env)
  if (model === 'scripted') return callScripted(request, opts)
  const [provider, ...rest] = model.split(':')
  const modelId = rest.join(':')
  if (provider !== 'openai-compatible' || !modelId) throw new ModelError('unknown_provider', false)
  const baseURL = env.ONDA_MODEL_BASE_URL?.trim()
  if (!baseURL) throw new ModelError('provider_not_configured', false)

  const startedAt = new Date()
  const idle = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let timedOut = false
  const watch = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timedOut = true
      idle.abort()
    }, opts.idleMs ?? IDLE_MS)
  }

  const endpoint = createOpenAICompatible({ name: 'onda', baseURL, apiKey: env.ONDA_MODEL_API_KEY?.trim() || undefined, includeUsage: true })
  let text = ''
  let firstTokenAt: Date | null = null
  let answered = modelId
  let finish: ModelReply['finish'] = 'stop'
  let usage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 }
  try {
    watch()
    // The SDK retries and logs on its own; the job retries, and a log line never holds provider text.
    const result = streamText({ model: endpoint.chatModel(modelId), system: request.system, messages: request.messages, maxOutputTokens: opts.maxOutputTokens, maxRetries: 0, abortSignal: AbortSignal.any([opts.signal, idle.signal]), onError: () => {} })
    for await (const part of result.fullStream) {
      watch()
      if (part.type === 'text-delta') {
        firstTokenAt ??= new Date()
        text += part.text
        opts.onText?.(part.text)
      } else if (part.type === 'finish-step') {
        answered = part.response.modelId || answered
      } else if (part.type === 'finish') {
        if (part.finishReason === 'length') finish = 'length'
        const total = part.totalUsage
        usage = { inputTokens: total.inputTokens ?? 0, outputTokens: total.outputTokens ?? 0, cachedInputTokens: total.inputTokenDetails.cacheReadTokens ?? 0 }
      } else if (part.type === 'error') {
        throw part.error
      }
    }
  } catch (error) {
    if (!timedOut && !opts.signal.aborted) throw toModelError(error)
  } finally {
    clearTimeout(timer)
  }
  if (timedOut && !opts.signal.aborted) throw new ModelError('model_timeout', true)
  if (opts.signal.aborted) finish = 'stopped'
  return { text, model: answered, finish, ...usage, startedAt, firstTokenAt, endedAt: new Date() }
}
