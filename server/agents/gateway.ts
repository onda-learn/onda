import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import {
  APICallError,
  embedMany,
  generateImage,
  jsonSchema,
  streamText,
  tool,
  type ModelMessage as SdkMessage,
} from 'ai'
import { callScripted } from './scripted-model.ts'
import { ModelError, type ModelMessage, type ModelReply, type ModelRequest, type ToolCall } from './model-types.ts'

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

// True when a conversation can run: the class resolves. Mây's is the dialogue class.
export function isModelConfigured(env: Env = process.env, cls: ModelClass = 'dialogue'): boolean {
  try {
    resolveModel(cls, env)
    return true
  } catch {
    return false
  }
}

// The silence that ends a call: no byte from the provider for this long, before or during the reply.
const IDLE_MS = 60_000

export type CallOptions = {
  modelClass: ModelClass
  maxOutputTokens: number
  signal: AbortSignal
  onText?: (text: string) => void
  idleMs?: number
  env?: Env
}

// A code and nothing else: provider text can hold the prompt, the reply or a key. A refused request is
// not retried; an outage, a timeout or a rate limit is.
const refusals: Record<number, string> = {
  401: 'model_unauthorized',
  403: 'model_unauthorized',
  404: 'model_not_found',
}

function toModelError(error: unknown): ModelError {
  if (error instanceof ModelError) return error
  if (!APICallError.isInstance(error)) return new ModelError('model_error', true)
  return fromStatus(error.statusCode ?? 0)
}

function fromStatus(status: number): ModelError {
  if (status === 429) return new ModelError('model_rate_limited', true)
  if (status >= 400 && status < 500 && status !== 408)
    return new ModelError(refusals[status] ?? 'model_bad_request', false)
  return new ModelError('model_unavailable', true)
}

// Onda's messages as the SDK's: a tool call is a part of the assistant message, a tool result a tool message.
const sdkMessages = (messages: ModelMessage[]): SdkMessage[] =>
  messages.map((m): SdkMessage => {
    if (m.role === 'tool') {
      // The result is text already: a skill's body as it is, any other result inside its marker.
      return {
        role: 'tool',
        content: [
          {
            type: 'tool-result',
            toolCallId: m.toolCallId,
            toolName: m.toolName,
            output: { type: m.isError ? 'error-text' : 'text', value: m.content },
          },
        ],
      }
    }
    if (m.role === 'assistant' && m.toolCalls?.length) {
      return {
        role: 'assistant',
        content: [
          ...(m.content ? [{ type: 'text' as const, text: m.content }] : []),
          ...m.toolCalls.map((c) => ({
            type: 'tool-call' as const,
            toolCallId: c.id,
            toolName: c.name,
            input: c.input,
          })),
        ],
      }
    }
    return { role: m.role, content: m.content }
  })

// A tool with no `execute`: the SDK reports the call and runs nothing. Onda's own loop runs each call as a step, and
// validates its arguments, so the schema here is only what the model reads.
const sdkTools = (tools: ModelRequest['tools']) =>
  tools?.length
    ? Object.fromEntries(
        tools.map((t) => [t.name, tool({ description: t.description, inputSchema: jsonSchema(t.inputSchema) })]),
      )
    : undefined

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

  const endpoint = createOpenAICompatible({
    name: 'onda',
    baseURL,
    apiKey: env.ONDA_MODEL_API_KEY?.trim() || undefined,
    includeUsage: true,
  })
  let text = ''
  const toolCalls: ToolCall[] = []
  let firstTokenAt: Date | null = null
  let answered = modelId
  let finish: ModelReply['finish'] = 'stop'
  let usage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 }
  try {
    watch()
    // The SDK retries and logs on its own; the job retries, and a log line never holds provider text.
    const result = streamText({
      model: endpoint.chatModel(modelId),
      system: request.system,
      messages: sdkMessages(request.messages),
      tools: sdkTools(request.tools),
      maxOutputTokens: opts.maxOutputTokens,
      maxRetries: 0,
      abortSignal: AbortSignal.any([opts.signal, idle.signal]),
      onError: () => {},
    })
    for await (const part of result.fullStream) {
      watch()
      if (part.type === 'text-delta') {
        firstTokenAt ??= new Date()
        text += part.text
        opts.onText?.(part.text)
      } else if (part.type === 'tool-call') {
        // A call the SDK could not parse comes with no usable input, which the argument check refuses.
        toolCalls.push({ id: part.toolCallId, name: part.toolName, input: part.invalid ? undefined : part.input })
      } else if (part.type === 'finish-step') {
        answered = part.response.modelId || answered
      } else if (part.type === 'finish') {
        if (part.finishReason === 'length') finish = 'length'
        const total = part.totalUsage
        usage = {
          inputTokens: total.inputTokens ?? 0,
          outputTokens: total.outputTokens ?? 0,
          cachedInputTokens: total.inputTokenDetails.cacheReadTokens ?? 0,
        }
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
  return {
    text,
    toolCalls: finish === 'stop' ? toolCalls : [],
    model: answered,
    finish,
    ...usage,
    startedAt,
    firstTokenAt,
    endedAt: new Date(),
  }
}

// The embedding model, as `openai-compatible:<model id>`. It stands outside the class chain: an unset setting means
// no search, never another model, because vectors of two models cannot be compared.
export function embeddingModel(env: Env = process.env): string | undefined {
  return env.ONDA_MODEL_EMBEDDING?.trim() || undefined
}

// Texts per request: under the limit of every provider, and a failed batch costs little.
const EMBED_BATCH = 64

// One vector per text, in order, and the setting that made them (stored with each piece, so a changed setting is seen).
export async function embed(
  texts: string[],
  opts: { signal?: AbortSignal; env?: Env } = {},
): Promise<{ model: string; vectors: number[][] }> {
  const env = opts.env ?? process.env
  const model = embeddingModel(env)
  if (!model) throw new ModelError('no_embedding_model', false)
  const [provider, ...rest] = model.split(':')
  const modelId = rest.join(':')
  if (provider !== 'openai-compatible' || !modelId) throw new ModelError('unknown_provider', false)
  const baseURL = env.ONDA_MODEL_BASE_URL?.trim()
  if (!baseURL) throw new ModelError('provider_not_configured', false)
  const endpoint = createOpenAICompatible({
    name: 'onda',
    baseURL,
    apiKey: env.ONDA_MODEL_API_KEY?.trim() || undefined,
  })
  const vectors: number[][] = []
  try {
    for (let i = 0; i < texts.length; i += EMBED_BATCH) {
      const batch = texts.slice(i, i + EMBED_BATCH)
      // The caller retries; a silent endpoint ends the call after a minute.
      // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one batch at a time keeps a small local model within its limits
      const result = await embedMany({
        model: endpoint.embeddingModel(modelId),
        values: batch,
        maxRetries: 0,
        abortSignal: AbortSignal.any([AbortSignal.timeout(IDLE_MS), ...(opts.signal ? [opts.signal] : [])]),
      })
      if (result.embeddings.length !== batch.length) throw new ModelError('model_error', true)
      vectors.push(...result.embeddings)
    }
  } catch (error) {
    throw toModelError(error)
  }
  return { model, vectors }
}

// The image model, as `openai-compatible:<model id>` (the images endpoint) or `openai-compatible-chat:<model id>` (chat
// completions, for multimodal models). It inherits from no class (ADR-0036): an unset setting means no
// image tool and no screen that generates, and nothing else is lost.
export function imageModel(env: Env = process.env): string | undefined {
  const value = env.ONDA_MODEL_IMAGE?.trim()
  return value && (value !== 'scripted' || scriptedAllowed(env)) ? value : undefined
}

export const isImageModelConfigured = (env: Env = process.env) => imageModel(env) !== undefined

// What the scripted image model returns: one pixel, a valid PNG, so tests need no network.
const SCRIPTED_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
)

// A generation ends when the endpoint stays silent this long; a local image model can be slow.
const IMAGE_MS = 120_000

// One image for one prompt: its bytes, and the setting that made it (for the step that records the call). The caller
// checks the bytes; the declared type is not trusted.
export async function generateImageBytes(
  prompt: string,
  opts: { signal?: AbortSignal; env?: Env } = {},
): Promise<{ model: string; bytes: Uint8Array }> {
  const env = opts.env ?? process.env
  const model = imageModel(env)
  if (!model) throw new ModelError('no_model', false)
  if (model === 'scripted') return { model, bytes: SCRIPTED_PNG }
  const [provider, ...rest] = model.split(':')
  const modelId = rest.join(':')
  if ((provider !== 'openai-compatible' && provider !== 'openai-compatible-chat') || !modelId)
    throw new ModelError('unknown_provider', false)
  const baseURL = env.ONDA_MODEL_BASE_URL?.trim()
  if (!baseURL) throw new ModelError('provider_not_configured', false)
  const apiKey = env.ONDA_MODEL_API_KEY?.trim() || undefined
  const abortSignal = AbortSignal.any([AbortSignal.timeout(IMAGE_MS), ...(opts.signal ? [opts.signal] : [])])
  if (provider === 'openai-compatible-chat') {
    // The SDK's chat model does not read `message.images`, so this is a plain request.
    try {
      const res = await fetch(`${baseURL.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'user', content: prompt }],
          modalities: ['text', 'image'],
        }),
        signal: abortSignal,
      })
      if (!res.ok) throw fromStatus(res.status)
      const reply = (await res.json()) as { choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[] }
      const url = reply.choices?.[0]?.message?.images?.[0]?.image_url?.url
      const match = typeof url === 'string' ? /^data:[^;,]*;base64,(.+)$/s.exec(url) : null
      if (!match) throw new ModelError('no_image', false)
      return { model, bytes: Uint8Array.from(Buffer.from(match[1]!, 'base64')) }
    } catch (error) {
      throw toModelError(error)
    }
  }
  const endpoint = createOpenAICompatible({ name: 'onda', baseURL, apiKey })
  try {
    const result = await generateImage({
      model: endpoint.imageModel(modelId),
      prompt,
      n: 1,
      maxRetries: 0,
      abortSignal,
    })
    return { model, bytes: result.image.uint8Array }
  } catch (error) {
    throw toModelError(error)
  }
}
