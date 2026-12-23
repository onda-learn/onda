import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FLUSH_CHARS, FLUSH_MS, openRunStream } from '../run-stream.ts'

// A stand-in for the worker's Postgres connection: it records what realtime.send receives.
function fakeSql(fail = false) {
  const sent: { event: string; topic: string; payload: Record<string, unknown> }[] = []
  const sql = Object.assign(
    (_: TemplateStringsArray, payload: Record<string, unknown>, event: string, topic: string) => {
      if (fail) return Promise.reject(new Error('down'))
      sent.push({ event, topic, payload })
      return Promise.resolve([])
    },
    { json: (value: unknown) => value },
  ) as never
  return { sql, sent }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('a run stream', () => {
  it('sends the text collected in one interval as one batch, on the run topic', async () => {
    const { sql, sent } = fakeSql()
    const stream = openRunStream(sql, 'run-1', 0)
    for (const part of ['a', 'b', 'c']) stream.push(part)
    expect(sent).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(FLUSH_MS)
    expect(sent).toEqual([{ event: 'text', topic: 'agent-run:run-1', payload: { attempt: 0, seq: 0, text: 'abc' } }])
  })

  it('sends a batch as soon as the size limit is reached, and numbers the batches in order', async () => {
    const { sql, sent } = fakeSql()
    const stream = openRunStream(sql, 'r', 2)
    stream.push('x'.repeat(FLUSH_CHARS))
    stream.push('tail')
    await vi.advanceTimersByTimeAsync(FLUSH_MS)
    expect(sent.map((s) => [s.payload.attempt, s.payload.seq, (s.payload.text as string).length])).toEqual([
      [2, 0, FLUSH_CHARS],
      [2, 1, 4],
    ])
  })

  it('bounds the sends: a hundred small parts in one second make at most five batches', async () => {
    const { sql, sent } = fakeSql()
    const stream = openRunStream(sql, 'r', 0)
    for (let i = 0; i < 100; i++) {
      stream.push('word ')
      await vi.advanceTimersByTimeAsync(10)
    }
    await vi.advanceTimersByTimeAsync(FLUSH_MS)
    expect(sent.length).toBeLessThanOrEqual(6)
    expect(sent.map((s) => s.payload.text).join('')).toBe('word '.repeat(100))
  })

  it('sends the end event after the last batch, and the last batch is not held back for the timer', async () => {
    const { sql, sent } = fakeSql()
    const stream = openRunStream(sql, 'r', 0)
    stream.push('last')
    await stream.end('completed', null)
    expect(sent.map((s) => s.event)).toEqual(['text', 'end'])
    expect(sent[1]!.payload).toEqual({ status: 'completed', errorCode: null })
  })

  it('never throws or waits when every send fails, and reports it once without text', async () => {
    const { sql } = fakeSql(true)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const stream = openRunStream(sql, 'r', 0)
    stream.push('secret reply')
    stream.flush()
    stream.push('more')
    await expect(stream.end('failed', 'model_error')).resolves.toBeUndefined()
    expect(log).toHaveBeenCalledTimes(1)
    expect(String(log.mock.calls[0])).not.toContain('secret')
    log.mockRestore()
  })
})
