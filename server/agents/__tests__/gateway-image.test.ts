import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { startFakeModel, type FakeModel, type FakeReply } from '@/tests/support/fake-model'
import { detectImageType } from '@/server/lessons/image-bytes'
import { generateImageBytes, imageModel, isImageModelConfigured, resolveModel } from '../gateway.ts'
import { ModelError } from '../model-types.ts'

let fake: FakeModel
let next: FakeReply = {}
beforeAll(async () => {
  fake = await startFakeModel(() => next)
})
afterAll(() => fake.close())
afterEach(() => {
  next = {}
  fake.requests.length = 0
})

const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const env = () => ({
  NODE_ENV: 'test',
  ONDA_MODEL_IMAGE: 'openai-compatible:image-model',
  ONDA_MODEL_BASE_URL: fake.baseUrl,
  ONDA_MODEL_API_KEY: 'not-a-real-key',
})
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'none',
    (e) => (e instanceof ModelError ? `${e.code}:${e.retryable}` : 'other'),
  )

describe('the image model setting (E11-REQ-63, ADR-0036)', () => {
  it('is not configured when unset or blank, and takes nothing from the classes', () => {
    expect(isImageModelConfigured({ NODE_ENV: 'test' })).toBe(false)
    expect(isImageModelConfigured({ NODE_ENV: 'test', ONDA_MODEL_IMAGE: '  ' })).toBe(false)
    const classes = { NODE_ENV: 'test', ONDA_MODEL_DIALOGUE: 'p:d', ONDA_MODEL_REASONING: 'p:r' }
    expect(isImageModelConfigured(classes)).toBe(false)
    // And the image setting is no class: it never answers one.
    expect(() => resolveModel('light', { NODE_ENV: 'test', ONDA_MODEL_IMAGE: 'p:i' })).toThrow(ModelError)
  })

  it('is configured when set, and `scripted` only in test and development', () => {
    expect(imageModel({ ONDA_MODEL_IMAGE: 'openai-compatible:m' })).toBe('openai-compatible:m')
    for (const mode of ['test', 'development'])
      expect(isImageModelConfigured({ NODE_ENV: mode, ONDA_MODEL_IMAGE: 'scripted' })).toBe(true)
    expect(isImageModelConfigured({ NODE_ENV: 'production', ONDA_MODEL_IMAGE: 'scripted' })).toBe(false)
  })
})

describe('generateImageBytes', () => {
  it('returns a valid PNG from the scripted model with no network', async () => {
    const out = await generateImageBytes('a lighthouse', { env: { NODE_ENV: 'test', ONDA_MODEL_IMAGE: 'scripted' } })
    expect(out.model).toBe('scripted')
    expect(detectImageType(out.bytes)).toBe('image/png')
  })

  it('calls the image endpoint of the base URL with the model and the prompt, and returns its bytes', async () => {
    next = { imageBase64: PNG_BASE64 }
    const out = await generateImageBytes('a lighthouse', { env: env() })
    expect(out.model).toBe('openai-compatible:image-model')
    expect(detectImageType(out.bytes)).toBe('image/png')
    expect(fake.requests).toHaveLength(1)
    expect(fake.requests[0]).toMatchObject({
      path: '/v1/images/generations',
      authorization: 'Bearer not-a-real-key',
      body: { model: 'image-model', prompt: 'a lighthouse' },
    })
  })

  it('reads the picture from a chat completion for `openai-compatible-chat:`', async () => {
    const chatEnv = () => ({ ...env(), ONDA_MODEL_IMAGE: 'openai-compatible-chat:google/gemini-nano-banana-3' })
    expect(isImageModelConfigured(chatEnv())).toBe(true)
    next = { chatImageBase64: PNG_BASE64 }
    const out = await generateImageBytes('a lighthouse', { env: chatEnv() })
    expect(out.model).toBe('openai-compatible-chat:google/gemini-nano-banana-3')
    expect(detectImageType(out.bytes)).toBe('image/png')
    expect(fake.requests[0]).toMatchObject({
      path: '/v1/chat/completions',
      authorization: 'Bearer not-a-real-key',
      body: {
        model: 'google/gemini-nano-banana-3',
        modalities: ['text', 'image'],
        messages: [{ role: 'user', content: 'a lighthouse' }],
      },
    })
    next = { chatImageBase64: null }
    expect(await codeOf(generateImageBytes('x', { env: chatEnv() }))).toBe('no_image:false')
    next = { status: 503 }
    expect(await codeOf(generateImageBytes('x', { env: chatEnv() }))).toBe('model_unavailable:true')
    next = { status: 401 }
    expect(await codeOf(generateImageBytes('x', { env: chatEnv() }))).toBe('model_unauthorized:false')
    expect(await codeOf(generateImageBytes('x', { env: { ...chatEnv(), ONDA_MODEL_BASE_URL: undefined } }))).toBe(
      'provider_not_configured:false',
    )
    expect(
      await codeOf(generateImageBytes('x', { env: { ...chatEnv(), ONDA_MODEL_IMAGE: 'openai-compatible-chat:' } })),
    ).toBe('unknown_provider:false')
  })

  it('fails with a code only, and retries only what can recover', async () => {
    next = { status: 401 }
    expect(await codeOf(generateImageBytes('x', { env: env() }))).toBe('model_unauthorized:false')
    next = { status: 503 }
    expect(await codeOf(generateImageBytes('x', { env: env() }))).toBe('model_unavailable:true')
    expect(await codeOf(generateImageBytes('x', { env: { NODE_ENV: 'test' } }))).toBe('no_model:false')
    expect(
      await codeOf(generateImageBytes('x', { env: { NODE_ENV: 'test', ONDA_MODEL_IMAGE: 'openai-compatible:m' } })),
    ).toBe('provider_not_configured:false')
    expect(await codeOf(generateImageBytes('x', { env: { NODE_ENV: 'test', ONDA_MODEL_IMAGE: 'other:m' } }))).toBe(
      'unknown_provider:false',
    )
  })
})
