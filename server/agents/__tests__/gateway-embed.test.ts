import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  EMBEDDING_SIZE,
  fakeEmbedding,
  startFakeModel,
  type FakeModel,
  type FakeReply,
} from '@/tests/support/fake-model'
import { embed, embeddingModel } from '../gateway.ts'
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

const env = () => ({
  NODE_ENV: 'test',
  ONDA_MODEL_EMBEDDING: 'openai-compatible:embed-model',
  ONDA_MODEL_BASE_URL: fake.baseUrl,
  ONDA_MODEL_API_KEY: 'not-a-real-key',
})
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'none',
    (e) => (e instanceof ModelError ? `${e.code}:${e.retryable}` : 'other'),
  )

describe('embed', () => {
  it('returns one vector per text, in order, with the model that made them', async () => {
    const texts = ['open questions', 'câu hỏi mở', 'closed questions']
    const out = await embed(texts, { env: env() })
    expect(out.model).toBe('openai-compatible:embed-model')
    expect(out.vectors).toHaveLength(3)
    expect(out.vectors.map((v) => v.length)).toEqual([EMBEDDING_SIZE, EMBEDDING_SIZE, EMBEDDING_SIZE])
    texts.forEach((t, i) => expect(out.vectors[i]).toEqual(fakeEmbedding(t)))
    expect(fake.requests[0]!.body.model).toBe('embed-model')
    expect(fake.requests[0]!.authorization).toBe('Bearer not-a-real-key')
  })

  it('sends texts in batches of 64', async () => {
    const out = await embed(
      Array.from({ length: 130 }, (_, i) => `text ${i}`),
      { env: env() },
    )
    expect(out.vectors).toHaveLength(130)
    expect(fake.requests.map((r) => r.body.input!.length)).toEqual([64, 64, 2])
  })

  it('sends no request for no text', async () => {
    expect((await embed([], { env: env() })).vectors).toEqual([])
    expect(fake.requests).toHaveLength(0)
  })

  it('refuses without a request when the setting is unset', async () => {
    expect(embeddingModel({ NODE_ENV: 'test', ONDA_MODEL_DIALOGUE: 'openai-compatible:chat' })).toBeUndefined()
    expect(
      await codeOf(
        embed(['x'], {
          env: { NODE_ENV: 'test', ONDA_MODEL_DIALOGUE: 'openai-compatible:chat', ONDA_MODEL_BASE_URL: fake.baseUrl },
        }),
      ),
    ).toBe('no_embedding_model:false')
    expect(fake.requests).toHaveLength(0)
  })

  it('maps a provider error to a code without the provider text', async () => {
    next = { status: 429 }
    expect(await codeOf(embed(['x'], { env: env() }))).toBe('model_rate_limited:true')
    next = { status: 401 }
    expect(await codeOf(embed(['x'], { env: env() }))).toBe('model_unauthorized:false')
    next = { status: 503 }
    expect(await codeOf(embed(['x'], { env: env() }))).toBe('model_unavailable:true')
  })

  it('refuses a model that is not openai-compatible, and a missing endpoint', async () => {
    expect(await codeOf(embed(['x'], { env: { ...env(), ONDA_MODEL_EMBEDDING: 'other:m' } }))).toBe(
      'unknown_provider:false',
    )
    expect(await codeOf(embed(['x'], { env: { ...env(), ONDA_MODEL_BASE_URL: '' } }))).toBe(
      'provider_not_configured:false',
    )
  })
})
