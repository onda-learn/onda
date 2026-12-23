import { afterEach, describe, expect, it, vi } from 'vitest'
import { startRun, stopRun, MAX_MESSAGE_CHARACTERS } from '../start-run.ts'

// A client that fails the test if the function reaches the database.
const rpc = vi.fn(() => Promise.reject(new Error('reached the database')))
const untouched = { rpc } as never
const input = (extra: object = {}) => ({
  messageId: crypto.randomUUID(),
  agentKey: 'may',
  lessonId: null,
  text: 'hello',
  context: null,
  ...extra,
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('startRun input', () => {
  it('refuses an empty or blank message, one over the limit, and a bad id, key or context, before any database call', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    const bad = [
      { text: '' },
      { text: '   \n' },
      { text: 'x'.repeat(MAX_MESSAGE_CHARACTERS + 1) },
      { messageId: 'nope' },
      { agentKey: 'nobody' },
      { lessonId: 'nope' },
      { context: { step: 'nowhere' } },
      { context: { step: 'quiz', extra: 1 } },
    ]
    for (const extra of bad)
      expect(await startRun(untouched, input(extra) as never), JSON.stringify(extra)).toEqual({
        success: false,
        error: 'invalid',
      })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('takes the slides step with the slide number and the activity, and starts the run', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    const ok = { rpc: vi.fn(async () => ({ data: 'run-1', error: null })) } as never
    const context = { step: 'slides', position: 3, activity_id: crypto.randomUUID(), choice: 'explain', language: 'vi' }
    expect(await startRun(ok, input({ context }) as never)).toEqual({ success: true, data: { runId: 'run-1' } })
  })

  it('counts characters, not bytes or UTF-16 units', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    const ok = { rpc: vi.fn(async () => ({ data: 'run-1', error: null })) } as never
    expect(await startRun(ok, input({ text: '😀'.repeat(MAX_MESSAGE_CHARACTERS) }) as never)).toEqual({
      success: true,
      data: { runId: 'run-1' },
    })
    expect(await startRun(ok, input({ text: '😀'.repeat(MAX_MESSAGE_CHARACTERS + 1) }) as never)).toEqual({
      success: false,
      error: 'invalid',
    })
  })
})

describe('startRun with an entry skill', () => {
  it('passes the skill name to the database, and passes none when there is none', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    const fn = vi.fn(async (...args: [string, object]) => ({ data: `run-${args.length}`, error: null }))
    await startRun({ rpc: fn } as never, input({ entrySkill: 'self-check' }) as never)
    await startRun({ rpc: fn } as never, input() as never)
    expect(fn.mock.calls[0]![1]).toMatchObject({ p_entry_skill: 'self-check' })
    expect(fn.mock.calls[1]![1]).toMatchObject({ p_entry_skill: undefined })
  })

  it('refuses an empty skill name and one over 64 characters before any database call', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    for (const entrySkill of ['', 'x'.repeat(65)])
      expect(await startRun(untouched, input({ entrySkill }) as never)).toEqual({ success: false, error: 'invalid' })
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('startRun with no model configured', () => {
  it('reports no_model and never reaches the database', async () => {
    vi.stubEnv('ONDA_MODEL_LIGHT', '')
    vi.stubEnv('ONDA_MODEL_DIALOGUE', '')
    vi.stubEnv('ONDA_MODEL_TOOL_HEAVY', '')
    vi.stubEnv('ONDA_MODEL_REASONING', '')
    expect(await startRun(untouched, input() as never)).toEqual({ success: false, error: 'no_model' })
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('database refusals', () => {
  const refuse = (code: string) =>
    ({ rpc: vi.fn(async () => ({ data: null, error: { code, message: 'raw sql text' } })) }) as never

  it('maps each refusal to a registry code and hides the raw message', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const expected = {
      ON002: 'forbidden',
      ON003: 'invalid',
      ON004: 'not_found',
      ON005: 'conflict',
      '42501': 'unauthenticated',
      '23514': 'invalid',
      XX000: 'unavailable',
    }
    for (const [state, error] of Object.entries(expected)) {
      const result = await startRun(refuse(state), input() as never)
      expect(result).toEqual({ success: false, error })
    }
    expect(log).toHaveBeenCalledTimes(1)
  })

  it('maps a stop of an unknown run to not_found and refuses a bad id', async () => {
    expect(await stopRun(refuse('ON007'), crypto.randomUUID())).toEqual({ success: false, error: 'not_found' })
    expect(await stopRun(untouched, 'nope')).toEqual({ success: false, error: 'invalid' })
  })
})
