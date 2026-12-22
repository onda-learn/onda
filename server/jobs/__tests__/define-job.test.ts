import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { defineJob, type JobContext } from '../define-job.ts'
import { jobs } from '../registry.ts'

const ctx: JobContext = { sql: {} as JobContext['sql'], retryCount: 0, retryLimit: 2 }

describe('defineJob', () => {
  const make = () => {
    const handler = vi.fn<(p: { n: number }) => Promise<void>>(async () => {})
    return { handler, job: defineJob('test-count', z.object({ n: z.number() }), handler, 2) }
  }

  it('runs the handler once with the parsed payload', async () => {
    const { handler, job } = make()
    await job.run({ n: 1 }, ctx)
    expect(handler).toHaveBeenCalledExactlyOnceWith({ n: 1 }, ctx)
  })

  it('rejects an invalid payload without calling the handler', async () => {
    const { handler, job } = make()
    await expect(job.run({ n: 'one' }, ctx)).rejects.toThrow()
    await expect(job.run(null, ctx)).rejects.toThrow()
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('registry', () => {
  it('lists each job kind once, dead-letter jobs included', () => {
    const names = jobs.flatMap((j) => [j.name, ...(j.deadLetter ? [j.deadLetter.name] : [])])
    expect(new Set(names).size).toBe(names.length)
  })

  it('runs the indexing job every five minutes', () => {
    expect(jobs.find((j) => j.name === 'index-lessons')?.cron).toBe('*/5 * * * *')
  })
})
