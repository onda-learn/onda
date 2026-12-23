import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { PgBoss } from 'pg-boss'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { newCaller, signedOut, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'
import { defineJob } from '../define-job.ts'
import { enqueue, txDb } from '../enqueue.ts'
import { selfCheck } from '../registry.ts'
import { startWorker } from '../../worker/worker.ts'

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
afterAll(() => sql.end())

const kind = () => `it-${randomUUID()}`
const payload = z.object({ token: z.string() })

async function stateOf(id: string): Promise<string | undefined> {
  const [row] = await sql`select state from pgboss.job where id = ${id}`
  return row?.state
}

async function until<T>(read: () => Promise<T | undefined | false>, ms = 20_000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const value = await read()
    if (value) return value
    if (Date.now() > end) throw new Error('timed out')
    await new Promise((r) => setTimeout(r, 100))
  }
}

const enqueueNow = (job: Parameters<typeof enqueue>[1], data: unknown) => sql.begin((tx) => enqueue(tx, job, data))

const stoppers: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stoppers.splice(0).map((stop) => stop()))
  vi.restoreAllMocks()
})
async function worker(jobs: Parameters<typeof startWorker>[0]) {
  const w = await startWorker(jobs, { databaseUrl, instanceName: `it-${randomUUID()}` })
  stoppers.push(w.stop)
  return w
}

type Proc = { child: ChildProcess; out: () => string; err: () => string; exit: Promise<number | null> }
function run(file: string, env: Record<string, string | undefined>): Proc {
  const child = spawn('node', [file], { env: { ...process.env, DATABASE_URL: undefined, ...env }, stdio: 'pipe' })
  let out = ''
  let err = ''
  child.stdout.on('data', (d) => (out += d))
  child.stderr.on('data', (d) => (err += d))
  const exit = new Promise<number | null>((resolve) => child.on('close', resolve))
  stoppers.push(async () => {
    child.kill('SIGKILL')
  })
  return { child, out: () => out, err: () => err, exit }
}
const workerProc = () => run('server/worker/main.ts', { DATABASE_URL: databaseUrl })

describe('worker process', () => {
  it('starts against the local stack and logs one ready line', async () => {
    const w = workerProc()
    await until(async () => w.out().includes('worker ready'))
    expect(w.out().match(/worker ready/g)).toHaveLength(1)
    w.child.kill('SIGTERM')
    expect(await w.exit).toBe(0)
  })

  it('exits non-zero with a clear message on a wrong or missing DATABASE_URL', async () => {
    const wrong = run('server/worker/main.ts', {
      DATABASE_URL: databaseUrl.replace('postgres:postgres', 'postgres:wrong'),
    })
    expect(await wrong.exit).toBe(1)
    expect(wrong.err()).toContain('DATABASE_URL')

    const missing = run('server/worker/main.ts', {})
    expect(await missing.exit).toBe(1)
    expect(missing.err()).toContain('DATABASE_URL')
  })

  it('on SIGTERM finishes the running job, starts no other, and exits 0', async () => {
    const w = workerProc()
    await until(async () => w.out().includes('worker ready'))
    const running = await enqueueNow(selfCheck, { delayMs: 3000 })
    const waiting = await enqueueNow(selfCheck, {})
    await until(async () => (await stateOf(running)) === 'active')
    w.child.kill('SIGTERM')
    expect(await w.exit).toBe(0)
    expect(await stateOf(running)).toBe('completed')
    expect(await stateOf(waiting)).toBe('created')
  })

  it('reports alive with a worker and not alive without one', async () => {
    const check = () =>
      spawnSync('node', ['server/worker/check.ts'], { env: { ...process.env, DATABASE_URL: databaseUrl } }).status
    expect(check()).toBe(1)
    const w = workerProc()
    await until(async () => w.out().includes('worker ready'))
    await until(async () => check() === 0)
    w.child.kill('SIGTERM')
    await w.exit
    expect(check()).toBe(1)
  })
})

describe('job registry', () => {
  it('runs a valid payload once and fails an invalid one without calling the handler', async () => {
    const handler = vi.fn<(p: { token: string }, ctx?: unknown) => Promise<void>>(async () => {})
    const job = defineJob(kind(), payload, handler, 0)
    await worker([job])
    const good = await enqueueNow(job, { token: 'ok' })
    const bad = await sql.begin((tx) => new PgBoss({ db: txDb(tx) }).send(job.name, { token: 5 }, { db: txDb(tx) }))
    await until(async () => (await stateOf(good!)) === 'completed' && (await stateOf(bad!)) === 'failed')
    expect(handler).toHaveBeenCalledExactlyOnceWith({ token: 'ok' }, expect.anything())
  })

  it('schedules a job that names a cron, so it runs with nobody enqueuing it', async () => {
    const job = defineJob(kind(), z.object({}), async () => {}, 0, { cron: '*/5 * * * *' })
    await worker([job])
    const [row] = await sql`select cron from pgboss.schedule where name = ${job.name}`
    expect(row?.cron).toBe('*/5 * * * *')
  })

  it('refuses to enqueue an invalid payload', async () => {
    const job = defineJob(kind(), payload, async () => {}, 0)
    await expect(enqueueNow(job, { token: 5 })).rejects.toThrow()
  })
})

describe('enqueue in a transaction', () => {
  it('leaves no job after a rollback and runs the job after a commit', async () => {
    const handler = vi.fn<(p: { token: string }, ctx?: unknown) => Promise<void>>(async () => {})
    const job = defineJob(kind(), payload, handler, 0)
    await worker([job])

    const token = randomUUID()
    await expect(
      sql.begin(async (tx) => {
        await enqueue(tx, job, { token })
        throw new Error('rollback')
      }),
    ).rejects.toThrow('rollback')
    expect(await sql`select id from pgboss.job where name = ${job.name}`).toHaveLength(0)
    expect(handler).not.toHaveBeenCalled()

    const id = await enqueueNow(job, { token })
    await until(async () => (await stateOf(id!)) === 'completed')
    expect(handler).toHaveBeenCalledExactlyOnceWith({ token }, expect.anything())
  })
})

describe('failure', () => {
  it('retries to the limit, ends failed, keeps working, and logs no payload', async () => {
    const secret = `secret-${randomUUID()}`
    const failing = vi.fn<(p: { token: string }, ctx?: unknown) => Promise<void>>(async () => {
      throw new Error('boom')
    })
    const bad = defineJob(kind(), payload, failing, 1)
    const fine = vi.fn<(p: { token: string }, ctx?: unknown) => Promise<void>>(async () => {})
    const good = defineJob(kind(), payload, fine, 0)
    const lines: string[] = []
    for (const level of ['log', 'error', 'warn'] as const) {
      vi.spyOn(console, level).mockImplementation((...a) => void lines.push(a.join(' ')))
    }
    await worker([bad, good])

    const failedId = await enqueueNow(bad, { token: secret })
    const goodId = await enqueueNow(good, { token: 'ok' })
    await until(async () => (await stateOf(failedId!)) === 'failed' && (await stateOf(goodId!)) === 'completed')

    expect(failing).toHaveBeenCalledTimes(2)
    expect(fine).toHaveBeenCalledTimes(1)
    const failure = lines.filter((l) => l.includes(failedId!))
    expect(failure.length).toBeGreaterThan(0)
    for (const line of failure) {
      expect(line).toContain(bad.name)
      expect(line).toContain('boom')
    }
    expect(lines.some((l) => l.includes(secret))).toBe(false)
  })
})

describe('isolation', () => {
  let member: Caller
  beforeAll(async () => {
    member = await newCaller()
    await (await startWorker([], { databaseUrl, instanceName: `it-${randomUUID()}` })).stop()
  })

  it('exposes no queue table through the Supabase API to anon or a member', async () => {
    for (const { client } of [signedOut(), member]) {
      const read = await client
        .schema('pgboss' as 'public')
        .from('job')
        .select('id')
        .limit(1)
      expect(read.error).not.toBeNull()
      const write = await client
        .schema('pgboss' as 'public')
        .from('job')
        .insert({ name: 'x' })
      expect(write.error).not.toBeNull()
      expect((await client.from('job').select('id')).error).not.toBeNull()
    }
  })

  it('refuses the anon and authenticated roles at the database', async () => {
    for (const role of ['anon', 'authenticated']) {
      await expect(
        sql.begin(async (tx) => {
          await tx.unsafe(`set local role ${role}`)
          await tx`select id from pgboss.job limit 1`
        }),
      ).rejects.toThrow(/permission denied/)
    }
  })
})
