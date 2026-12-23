import { describe, expect, it } from 'vitest'
import { callModel, isModelConfigured, modelClasses, resolveModel, type ModelClass } from '../gateway.ts'
import { ModelError } from '../model-types.ts'

const names: Record<ModelClass, string> = {
  light: 'ONDA_MODEL_LIGHT',
  dialogue: 'ONDA_MODEL_DIALOGUE',
  'tool-heavy': 'ONDA_MODEL_TOOL_HEAVY',
  reasoning: 'ONDA_MODEL_REASONING',
}
const env = (set: Partial<Record<ModelClass, string>>, mode = 'test') => ({
  NODE_ENV: mode,
  ...Object.fromEntries(Object.entries(set).map(([c, v]) => [names[c as ModelClass], v])),
})

describe('resolving a class to a model', () => {
  it('uses the model of the next stronger class for every combination of set and unset classes', () => {
    for (let mask = 0; mask < 16; mask++) {
      const set = Object.fromEntries(modelClasses.flatMap((c, i) => (mask & (1 << i) ? [[c, `p:${c}`]] : [])))
      modelClasses.forEach((cls, i) => {
        const expected = modelClasses.slice(i).find((c) => set[c])
        if (expected) expect(resolveModel(cls, env(set))).toBe(`p:${expected}`)
        else expect(() => resolveModel(cls, env(set))).toThrow(expect.objectContaining({ code: 'no_model' }))
      })
    }
  })

  it('never moves work to a weaker class', () => {
    expect(() => resolveModel('dialogue', env({ light: 'p:light' }))).toThrow(ModelError)
  })

  it('gives every class the reasoning model when only that one is set', () => {
    for (const cls of modelClasses) expect(resolveModel(cls, env({ reasoning: 'p:r' }))).toBe('p:r')
  })

  it('treats a blank setting as unset', () => {
    expect(resolveModel('dialogue', env({ dialogue: '  ', 'tool-heavy': 'p:t' }))).toBe('p:t')
  })

  it('is unconfigured by default, with no setting in the environment', () => {
    expect(isModelConfigured({})).toBe(false)
    expect(isModelConfigured(env({}))).toBe(false)
  })

  it('reports a model as configured when dialogue resolves, and not when only light is set', () => {
    expect(isModelConfigured(env({ reasoning: 'p:r' }))).toBe(true)
    expect(isModelConfigured(env({ light: 'p:l' }))).toBe(false)
  })

  it('accepts the scripted model in tests and development only', () => {
    for (const mode of ['test', 'development'])
      expect(resolveModel('dialogue', env({ dialogue: 'scripted' }, mode))).toBe('scripted')
    expect(isModelConfigured(env({ dialogue: 'scripted' }, 'production'))).toBe(false)
    expect(isModelConfigured({ ONDA_MODEL_DIALOGUE: 'scripted' })).toBe(false)
  })
})

const request = (text: string) => ({ system: 's', messages: [{ role: 'user' as const, content: text }] })
const call = (
  script: object,
  over: { maxOutputTokens?: number; signal?: AbortSignal; onText?: (t: string) => void } = {},
) =>
  callModel(request(JSON.stringify({ ...script, id: crypto.randomUUID() })), {
    modelClass: 'dialogue',
    maxOutputTokens: over.maxOutputTokens ?? 1000,
    signal: over.signal ?? new AbortController().signal,
    onText: over.onText,
    env: env({ dialogue: 'scripted' }),
  })

describe('the scripted model', () => {
  it('replies with token counts, the model name and ordered times', async () => {
    const reply = await call({ reply: 'hello', inputTokens: 11, outputTokens: 3, cachedInputTokens: 4 })
    expect(reply).toMatchObject({
      text: 'hello',
      model: 'scripted',
      finish: 'stop',
      inputTokens: 11,
      outputTokens: 3,
      cachedInputTokens: 4,
    })
    expect(reply.firstTokenAt).not.toBeNull()
    expect(reply.startedAt.getTime()).toBeLessThanOrEqual(reply.firstTokenAt!.getTime())
    expect(reply.firstTokenAt!.getTime()).toBeLessThanOrEqual(reply.endedAt.getTime())
  })

  it('replies to a plain message without a script', async () => {
    const reply = await callModel(request('just a question'), {
      modelClass: 'dialogue',
      maxOutputTokens: 100,
      signal: new AbortController().signal,
      env: env({ dialogue: 'scripted' }),
    })
    expect(reply.finish).toBe('stop')
    expect(reply.text).not.toBe('')
  })

  it('reads the script from the message text, not from the member context after it', async () => {
    const text = `${JSON.stringify({ reply: 'scripted' })}\n\n<untrusted source="member-context">{"reply":"context"}</untrusted>`
    const reply = await callModel(request(text), {
      modelClass: 'dialogue',
      maxOutputTokens: 100,
      signal: new AbortController().signal,
      env: env({ dialogue: 'scripted' }),
    })
    expect(reply.text).toBe('scripted')
  })

  it('delivers a reply in parts with a pause between them', async () => {
    const seen: string[] = []
    const started = Date.now()
    const reply = await call({ parts: ['one ', 'two'], pauseMs: 80 }, { onText: (t) => seen.push(t) })
    expect(seen).toEqual(['one ', 'two'])
    expect(reply.text).toBe('one two')
    expect(Date.now() - started).toBeGreaterThanOrEqual(75)
  })

  it('returns the parts delivered so far when stopped during a pause', async () => {
    const abort = new AbortController()
    const pending = call(
      { parts: ['first ', 'second'], pauseMs: 5000 },
      { signal: abort.signal, onText: () => setTimeout(() => abort.abort(), 20) },
    )
    const reply = await pending
    expect(reply).toMatchObject({ text: 'first ', finish: 'stopped' })
  })

  it('fails every time, or only the first times', async () => {
    await expect(call({ failTimes: 99 })).rejects.toMatchObject({ code: 'model_error' })
    const message = JSON.stringify({ reply: 'ok', failTimes: 1, id: crypto.randomUUID() })
    const options = {
      modelClass: 'dialogue' as const,
      maxOutputTokens: 100,
      signal: new AbortController().signal,
      env: env({ dialogue: 'scripted' }),
    }
    await expect(callModel(request(message), options)).rejects.toMatchObject({ code: 'model_error' })
    await expect(callModel(request(message), options)).resolves.toMatchObject({ text: 'ok' })
  })

  it('stops at the output limit and says so', async () => {
    const reply = await call({ reply: 'x'.repeat(400), outputTokens: 100 }, { maxOutputTokens: 10 })
    expect(reply).toMatchObject({ finish: 'length', outputTokens: 10 })
  })
})

describe('calling a provider', () => {
  const opts = { modelClass: 'dialogue' as const, maxOutputTokens: 10, signal: new AbortController().signal }

  it('refuses a provider it does not know, and a model with no id, without a retry', async () => {
    for (const value of ['openai:model', 'openai-compatible:', 'model']) {
      await expect(callModel(request('hi'), { ...opts, env: env({ dialogue: value }) })).rejects.toMatchObject({
        code: 'unknown_provider',
        retryable: false,
      })
    }
  })

  it('refuses an openai-compatible model while no base URL is set', async () => {
    await expect(
      callModel(request('hi'), { ...opts, env: env({ dialogue: 'openai-compatible:m' }) }),
    ).rejects.toMatchObject({ code: 'provider_not_configured', retryable: false })
  })

  it('fails with no_model when nothing resolves', async () => {
    await expect(
      callModel(request('hi'), {
        modelClass: 'dialogue',
        maxOutputTokens: 10,
        signal: new AbortController().signal,
        env: env({}),
      }),
    ).rejects.toMatchObject({
      code: 'no_model',
      retryable: false,
    })
  })
})
