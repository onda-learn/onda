import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { defineJob } from '../define-job.ts'
import { jobs } from '../registry.ts'

describe('defineJob', () => {
  const make = () => {
    const handler = vi.fn<(p: { n: number }) => Promise<void>>(async () => {})
    return { handler, job: defineJob('test-count', z.object({ n: z.number() }), handler, 2) }
  }

  it('runs the handler once with the parsed payload', async () => {
    const { handler, job } = make()
    await job.run({ n: 1 })
    expect(handler).toHaveBeenCalledExactlyOnceWith({ n: 1 })
  })

  it('rejects an invalid payload without calling the handler', async () => {
    const { handler, job } = make()
    await expect(job.run({ n: 'one' })).rejects.toThrow()
    await expect(job.run(null)).rejects.toThrow()
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('registry', () => {
  it('lists each job kind once', () => {
    const names = jobs.map((j) => j.name)
    expect(new Set(names).size).toBe(names.length)
  })
})
