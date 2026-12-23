import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { queueTidyUp, TIDY_DELAY_MS } from '@/server/agents/tidy-up'
import { agentRun, tidyUpJob } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, scriptText, startRunOk, waitFor } from '@/tests/support/agents'
import { newCaller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// When the tidy-up is queued (E10-REQ-21). The clock is injected: no test waits for 30 minutes.
const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
let stopWorker: () => Promise<void>
beforeAll(async () => {
  stopWorker = (await startWorker([tidyUpJob, agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` }))
    .stop
})
beforeEach(() => void vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted'))
afterEach(() => void vi.unstubAllEnvs())
afterAll(async () => {
  await stopWorker()
  await sql.end()
})

const jobsOf = (memberId: string) =>
  sql`select id, state, start_after from pgboss.job where name = 'tidy-up' and data ->> 'memberId' = ${memberId} order by created_on`
const t0 = new Date('2026-12-22T09:00:00Z')

describe('queueing the tidy-up', () => {
  it('queues one job to start 30 minutes later, and a second run moves it 30 minutes after that run', async () => {
    const who = await newCaller()
    await queueTidyUp(sql, who.id, t0, { ONDA_MODEL_DIALOGUE: 'scripted', NODE_ENV: 'test' })
    const [first] = await jobsOf(who.id)
    expect(new Date(first!.start_after).toISOString()).toBe(new Date(t0.getTime() + TIDY_DELAY_MS).toISOString())

    const later = new Date(t0.getTime() + 5 * 60_000)
    await queueTidyUp(sql, who.id, later, { ONDA_MODEL_DIALOGUE: 'scripted', NODE_ENV: 'test' })
    const rows = await jobsOf(who.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: first!.id, state: 'created' })
    expect(new Date(rows[0]!.start_after).toISOString()).toBe('2026-12-22T09:35:00.000Z')
  })

  it('keeps one job for each member', async () => {
    const [a, b] = [await newCaller(), await newCaller()]
    for (const who of [a, b]) await queueTidyUp(sql, who.id, t0, { ONDA_MODEL_DIALOGUE: 'scripted', NODE_ENV: 'test' })
    expect([(await jobsOf(a.id)).length, (await jobsOf(b.id)).length]).toEqual([1, 1])
  })

  it('queues a new job when the last one has started', async () => {
    const who = await newCaller()
    await queueTidyUp(sql, who.id, t0, { ONDA_MODEL_DIALOGUE: 'scripted', NODE_ENV: 'test' })
    await sql`update pgboss.job set state = 'active' where name = 'tidy-up' and data ->> 'memberId' = ${who.id}`
    await queueTidyUp(sql, who.id, t0, { ONDA_MODEL_DIALOGUE: 'scripted', NODE_ENV: 'test' })
    expect((await jobsOf(who.id)).map((j) => j.state)).toEqual(['active', 'created'])
  })

  it('queues nothing when no model is configured', async () => {
    const who = await newCaller()
    await queueTidyUp(sql, who.id, t0, {})
    expect(await jobsOf(who.id)).toEqual([])
  })

  it('is queued when a run of Mây ends', async () => {
    const who = await newCaller()
    await finalRun(who, await startRunOk(who, scriptText({ reply: 'Hello.' })))
    const [job] = await waitFor(async () => {
      const rows = await jobsOf(who.id)
      return rows.length > 0 && rows
    })
    expect(job).toMatchObject({ state: 'created' })
    expect(new Date(job!.start_after).getTime()).toBeGreaterThan(Date.now() + TIDY_DELAY_MS - 60_000)
  })
})
