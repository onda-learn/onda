import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { startFakeModel, type FakeModel, type FakeReply } from '@/tests/support/fake-model'
import { callModel } from '../gateway.ts'

// The gateway against a fake OpenAI-compatible endpoint, through the real AI SDK.
let fake: FakeModel
let next: FakeReply = {}
beforeAll(async () => {
  fake = await startFakeModel(() => next)
})
afterAll(() => fake.close())
afterEach(() => {
  next = {}
  fake.requests.length = 0
  vi.restoreAllMocks()
})

const FAKE_KEY = 'not-a-real-key'
const request = { system: 'the system text', messages: [{ role: 'user' as const, content: 'first' }, { role: 'assistant' as const, content: 'second' }, { role: 'user' as const, content: 'third' }] }
const call = (over: { maxOutputTokens?: number; signal?: AbortSignal; idleMs?: number; onText?: (t: string) => void; apiKey?: string } = {}) =>
  callModel(request, {
    modelClass: 'dialogue',
    maxOutputTokens: over.maxOutputTokens ?? 50,
    signal: over.signal ?? new AbortController().signal,
    idleMs: over.idleMs,
    onText: over.onText,
    env: { NODE_ENV: 'test', ONDA_MODEL_DIALOGUE: 'openai-compatible:requested-model', ONDA_MODEL_BASE_URL: fake.baseUrl, ...(over.apiKey ? { ONDA_MODEL_API_KEY: over.apiKey } : {}) },
  })

describe('an openai-compatible model', () => {
  it('fills the whole reply, and sends the system text, the messages and the output limit', async () => {
    next = { parts: ['Hel', 'lo'], model: 'answering-model', usage: { prompt: 12, completion: 4, cached: 5 } }
    const seen: string[] = []
    const reply = await call({ onText: (t) => seen.push(t), apiKey: FAKE_KEY })
    expect(reply).toMatchObject({ text: 'Hello', model: 'answering-model', finish: 'stop', inputTokens: 12, outputTokens: 4, cachedInputTokens: 5 })
    expect(seen).toEqual(['Hel', 'lo'])
    expect(reply.startedAt.getTime()).toBeLessThanOrEqual(reply.firstTokenAt!.getTime())
    expect(reply.firstTokenAt!.getTime()).toBeLessThanOrEqual(reply.endedAt.getTime())
    const [sent] = fake.requests
    expect(sent!.body).toMatchObject({ model: 'requested-model', max_tokens: 50, stream: true })
    expect(sent!.body.messages).toEqual([{ role: 'system', content: 'the system text' }, ...request.messages])
    expect(sent!.authorization).toBe(`Bearer ${FAKE_KEY}`)
  })

  it('sends no authorization header when no key is set', async () => {
    await call()
    expect(fake.requests[0]!.authorization).toBeUndefined()
  })

  it('completes with zero counts when the provider reports no usage', async () => {
    next = { usage: null }
    expect(await call()).toMatchObject({ text: 'Fake reply.', finish: 'stop', inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 })
  })

  it('reports the output limit when the provider cuts the reply', async () => {
    next = { parts: ['long ', 'reply'], finish: 'length' }
    expect(await call({ maxOutputTokens: 2 })).toMatchObject({ text: 'long reply', finish: 'length' })
  })

  it('returns the text so far when the stop signal fires during the reply', async () => {
    next = { parts: ['one ', 'two ', 'three'], pauseMs: 400 }
    const stop = new AbortController()
    const reply = await call({ signal: stop.signal, onText: () => setTimeout(() => stop.abort(), 100) })
    expect(reply).toMatchObject({ text: 'one ', finish: 'stopped' })
  })
})

describe('a provider failure', () => {
  const cases: [number, string, boolean][] = [
    [401, 'model_unauthorized', false],
    [403, 'model_unauthorized', false],
    [404, 'model_not_found', false],
    [400, 'model_bad_request', false],
    [500, 'model_unavailable', true],
    [503, 'model_unavailable', true],
    [429, 'model_rate_limited', true],
  ]
  it.each(cases)('turns status %i into %s, retryable %s, with no provider text', async (status, code, retryable) => {
    next = { status }
    const log = vi.spyOn(console, 'error')
    const error = await call({ apiKey: FAKE_KEY }).catch((e: unknown) => e)
    expect(error).toMatchObject({ code, retryable, message: code })
    expect(fake.requests).toHaveLength(1)
    expect(log).not.toHaveBeenCalled()
  })

  it('times out a provider that never answers, and one that goes silent in the reply', async () => {
    next = { hang: true }
    await expect(call({ idleMs: 200 })).rejects.toMatchObject({ code: 'model_timeout', retryable: true })
    next = { parts: ['a', 'b'], pauseMs: 1000 }
    await expect(call({ idleMs: 200 })).rejects.toMatchObject({ code: 'model_timeout', retryable: true })
  })

  it('stops a call that hangs when the member stops the run', async () => {
    next = { hang: true }
    const stop = new AbortController()
    setTimeout(() => stop.abort(), 100)
    expect(await call({ signal: stop.signal, idleMs: 5000 })).toMatchObject({ text: '', finish: 'stopped' })
  })

  it('treats an unreachable endpoint as an outage', async () => {
    const down = await startFakeModel()
    const baseUrl = down.baseUrl
    await down.close()
    const error = await callModel(request, { modelClass: 'dialogue', maxOutputTokens: 5, signal: new AbortController().signal, env: { NODE_ENV: 'test', ONDA_MODEL_DIALOGUE: 'openai-compatible:m', ONDA_MODEL_BASE_URL: baseUrl } }).catch((e: unknown) => e)
    expect(error).toMatchObject({ code: 'model_unavailable', retryable: true })
  })
})
