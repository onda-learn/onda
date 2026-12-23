import { spawn } from 'node:child_process'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { definitionHash, may, safetyRules } from '@/server/agents/definitions'
import { callModel } from '@/server/agents/gateway'
import { runAgent } from '@/server/agents/run'
import { UNTRUSTED_OPEN } from '@/server/agents/request'
import { stopRun } from '@/server/agents/start-run'
import type { Script } from '@/server/agents/scripted-model'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, messagesOf, newThread, runOf, scriptText, startRunOk, waitFor } from '@/tests/support/agents'
import { newCaller, service } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Counts every model call, and still makes it.
vi.mock('@/server/agents/gateway', async (original) => {
  const real = await original<typeof import('@/server/agents/gateway')>()
  return { ...real, callModel: vi.fn(real.callModel) }
})

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
const instance = () => `it-${crypto.randomUUID()}`

// Every console line, so a test can search the logs for member text.
const lines: string[] = []
const logged = () => lines.join('\n')
beforeEach(() => {
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
})
afterEach(() => {
  vi.unstubAllEnvs()
})
afterAll(() => sql.end())

const stepsOf = (runId: string) => sql`select * from public.agent_run_steps where run_id = ${runId} order by position`
const requestsAbout = (marker: string) =>
  vi
    .mocked(callModel)
    .mock.calls.map(([request]) => request)
    .filter((r) => r.messages.some((m) => m.content.includes(marker)))
const idOf = (text: string) => (JSON.parse(text) as { id: string }).id

describe('a run in the worker', () => {
  let stopWorker: () => Promise<void>
  beforeAll(async () => {
    for (const level of ['log', 'error', 'warn'] as const)
      vi.spyOn(console, level).mockImplementation((...a) => void lines.push(a.join(' ')))
    stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: instance() })).stop
  })
  afterAll(async () => {
    await stopWorker()
    vi.restoreAllMocks()
  })

  it('stores the reply, completes the run and records one step with every measurement', async () => {
    const member = await newCaller()
    const reply = `reply-${crypto.randomUUID()}`
    const text = scriptText({ reply, inputTokens: 11, outputTokens: 3, cachedInputTokens: 4 })
    const runId = await startRunOk(member, text)
    const run = await finalRun(member, runId)

    expect(run).toMatchObject({
      status: 'completed',
      error_code: null,
      agent_key: 'may',
      definition_hash: definitionHash(may),
    })
    for (const field of ['started_at', 'finished_at', 'heartbeat_at'] as const) expect(run[field]).not.toBeNull()
    const messages = await messagesOf(member, run.conversation_id)
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(messages[1]).toMatchObject({ content: [{ type: 'text', text: reply }], run_id: runId })

    const steps = await stepsOf(runId)
    expect(steps).toHaveLength(1)
    const [step] = steps
    expect(step).toMatchObject({
      position: 1,
      kind: 'model_call',
      model_class: 'dialogue',
      model: 'scripted',
      input_tokens: 11,
      output_tokens: 3,
      cached_input_tokens: 4,
      error_code: null,
      key: null,
      effect_key: null,
    })
    expect(step!.started_at.getTime()).toBeLessThanOrEqual(step!.first_token_at.getTime())
    expect(step!.first_token_at.getTime()).toBeLessThanOrEqual(step!.ended_at.getTime())

    const id = idOf(text)
    expect(JSON.stringify(steps)).not.toContain(id)
    expect(JSON.stringify(steps)).not.toContain(reply)
    expect(logged()).not.toContain(id)
    expect(logged()).not.toContain(reply)
  })

  it('sends the same system text on every run, and the member context as marked untrusted text', async () => {
    const member = await newCaller()
    const first = scriptText({ reply: 'one' })
    const second = scriptText({ reply: 'two' })
    await finalRun(member, await startRunOk(member, first))
    await finalRun(
      member,
      await startRunOk(member, second, { context: { step: 'quiz', question_id: crypto.randomUUID() } }),
    )

    const [a] = requestsAbout(idOf(first))
    const [b] = requestsAbout(idOf(second))
    expect(a!.system).toBe(b!.system)
    expect(a!.system.startsWith(safetyRules)).toBe(true)
    // The prompt names the marker; no member context sits in the system text.
    expect(a!.system).not.toContain('"step"')
    expect(a!.messages.at(-1)!.content).not.toContain(UNTRUSTED_OPEN)
    expect(b!.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(b!.messages.at(-1)!.content).toContain(`${UNTRUSTED_OPEN}{"step":"quiz","question_id"`)
    expect(b!.messages.at(-1)!.content.endsWith('</untrusted>')).toBe(true)
  })

  it('fails a reply over the output limit and keeps the step that measured it', async () => {
    const member = await newCaller()
    const runId = await startRunOk(member, scriptText({ reply: 'long', outputTokens: may.maxOutputTokens + 500 }))
    const run = await finalRun(member, runId)
    expect(run).toMatchObject({ status: 'failed', error_code: 'output_limit' })
    expect(await stepsOf(runId)).toMatchObject([{ position: 1, output_tokens: may.maxOutputTokens }])
    expect((await messagesOf(member, run.conversation_id)).map((m) => m.role)).toEqual(['user'])
  })

  it('retries a failing model call to the limit, then fails the run with a code and no step or text in the logs', async () => {
    const member = await newCaller()
    const text = scriptText({ failTimes: 99 })
    const runId = await startRunOk(member, text)
    const run = await finalRun(member, runId, 40_000)
    expect(run).toMatchObject({ status: 'failed', error_code: 'model_error' })
    expect(requestsAbout(idOf(text))).toHaveLength(3)
    expect(await stepsOf(runId)).toHaveLength(0)
    expect((await messagesOf(member, run.conversation_id)).map((m) => m.role)).toEqual(['user'])
    expect(logged()).toContain('model_error')
    expect(logged()).not.toContain(idOf(text))
  })

  it('completes with one model-call step when the first call fails and the retry succeeds', async () => {
    const member = await newCaller()
    const text = scriptText({ reply: 'second time', failTimes: 1 })
    const runId = await startRunOk(member, text)
    const run = await finalRun(member, runId, 40_000)
    expect(run).toMatchObject({ status: 'completed', error_code: null })
    expect(requestsAbout(idOf(text))).toHaveLength(2)
    expect(await stepsOf(runId)).toMatchObject([{ position: 1, kind: 'model_call' }])
    expect((await messagesOf(member, run.conversation_id)).map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('ends a stopped run as cancelled and stores the text produced so far', async () => {
    const member = await newCaller()
    const other = await newCaller()
    const runId = await startRunOk(member, scriptText({ parts: ['first ', 'second'], pauseMs: 15_000 }))
    await waitFor(async () => (await runOf(member, runId))?.status === 'running')
    await new Promise((resolve) => setTimeout(resolve, 500))

    expect(await stopRun(other.client, runId)).toEqual({ success: false, error: 'not_found' })
    expect((await runOf(member, runId))?.status).toBe('running')
    const started = Date.now()
    expect(await stopRun(member.client, runId)).toEqual({ success: true, data: null })
    const run = await finalRun(member, runId)

    expect(Date.now() - started).toBeLessThan(8_000)
    expect(run).toMatchObject({ status: 'cancelled', error_code: null })
    expect(run.cancel_requested_at).not.toBeNull()
    expect((await messagesOf(member, run.conversation_id)).map((m) => [m.role, m.content])).toEqual([
      ['user', expect.anything()],
      ['assistant', [{ type: 'text', text: 'first ' }]],
    ])
    expect(await stepsOf(runId)).toHaveLength(1)
    // Asking again after the end changes nothing.
    expect(await stopRun(member.client, runId)).toEqual({ success: true, data: null })
    expect((await runOf(member, runId))?.status).toBe('cancelled')
  })
})

describe('a run called directly', () => {
  const attempt = (runId: string, extra: Partial<Parameters<typeof runAgent>[2]> = {}) =>
    runAgent(sql, runId, { retryCount: 0, retryLimit: 2, ...extra })
  const statusOf = async (runId: string) =>
    (await service.from('agent_runs').select('status, error_code').eq('id', runId).single()).data

  it('fails a run whose agent has a step limit it exceeds, before any call', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, { run: { agent_key: 'tiny' } })
    await attempt(runId, { agents: { tiny: { ...may, key: 'tiny', maxSteps: 0 } } })
    expect(await statusOf(runId)).toEqual({ status: 'failed', error_code: 'step_limit' })
    expect(await stepsOf(runId)).toHaveLength(0)
  })

  it('runs a thread whose agent is within its step limit', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, { run: { agent_key: 'tiny' } })
    await attempt(runId, { agents: { tiny: { ...may, key: 'tiny', maxSteps: 1 } } })
    expect(await statusOf(runId)).toEqual({ status: 'completed', error_code: null })
  })

  it('fails a run of an agent that does not exist', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, { run: { agent_key: 'nobody' } })
    await attempt(runId)
    expect(await statusOf(runId)).toEqual({ status: 'failed', error_code: 'unknown_agent' })
  })

  it('ends a run that was stopped before the worker took it, with no model call', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, { run: { cancel_requested_at: new Date().toISOString() } })
    const calls = vi.mocked(callModel).mock.calls.length
    await attempt(runId)
    expect(await statusOf(runId)).toEqual({ status: 'cancelled', error_code: null })
    expect(vi.mocked(callModel).mock.calls.length).toBe(calls)
    expect(await stepsOf(runId)).toHaveLength(0)
  })

  it('leaves a run that has ended alone when its job arrives again', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, {
      run: { status: 'completed', finished_at: new Date().toISOString() },
    })
    await attempt(runId)
    expect(await statusOf(runId)).toEqual({ status: 'completed', error_code: null })
    expect(await stepsOf(runId)).toHaveLength(0)
  })

  it('fails at once, with no retry, when no model is configured', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id)
    vi.stubEnv('ONDA_MODEL_DIALOGUE', '')
    await attempt(runId)
    expect(await statusOf(runId)).toEqual({ status: 'failed', error_code: 'no_model' })
  })

  it('throws a model error while retries remain, and fails the run on the last attempt', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, { text: scriptText({ failTimes: 99 }) })
    await expect(attempt(runId, { retryCount: 1 })).rejects.toMatchObject({ code: 'model_error' })
    expect((await statusOf(runId))?.status).toBe('running')
    await attempt(runId, { retryCount: 2 })
    expect(await statusOf(runId)).toEqual({ status: 'failed', error_code: 'model_error' })
  })
})

describe('a lost worker', () => {
  const lost = async (script: Script, beforeRestart: string) => {
    const env = {
      ...process.env,
      DATABASE_URL: databaseUrl,
      NODE_ENV: 'test' as const,
      ONDA_MODEL_DIALOGUE: 'scripted',
    }
    // A separate process that takes agent runs only, under its own instance name, so it leaves the other worker tests alone.
    const code = `const { startWorker } = await import('./server/worker/worker.ts'); const { agentRun } = await import('./server/jobs/registry.ts'); await startWorker([agentRun], { databaseUrl: process.env.DATABASE_URL, instanceName: 'it-${crypto.randomUUID()}' })`
    const child = spawn('node', ['--input-type=module', '-e', code], { env, stdio: 'pipe' })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    const exited = new Promise((resolve) => child.on('close', resolve))
    try {
      await waitFor(async () => out.includes('worker ready'))
      const member = await newCaller()
      const runId = await startRunOk(member, scriptText(script))
      await waitFor(async () => (await runOf(member, runId))?.status === 'running')
      const [job] = await sql`select id from pgboss.job where data->>'runId' = ${runId}`
      await waitFor(async () => (await sql`select state from pgboss.job where id = ${job!.id}`)[0]?.state === 'active')
      child.kill('SIGKILL')
      await exited
      // The worker has been silent for an hour.
      await sql.unsafe(
        `update pgboss.job set heartbeat_on = now() - interval '1 hour' ${beforeRestart} where id = '${job!.id}'`,
      )
      return { member, runId, jobId: job!.id as string }
    } catch (error) {
      child.kill('SIGKILL')
      throw error
    }
  }
  const restart = async () =>
    (
      await startWorker([agentRun], {
        databaseUrl,
        instanceName: instance(),
        boss: { superviseIntervalSeconds: 1, monitorIntervalSeconds: 1 },
      })
    ).stop

  it('retries a run whose worker stopped sending heartbeats, and completes it', async () => {
    const { member, runId, jobId } = await lost({ parts: ['a', 'b'], pauseMs: 5000 }, '')
    const stop = await restart()
    try {
      const run = await finalRun(member, runId, 45_000)
      expect(run.status).toBe('completed')
      expect((await messagesOf(member, run.conversation_id)).at(-1)?.content).toEqual([{ type: 'text', text: 'ab' }])
      expect((await sql`select retry_count from pgboss.job where id = ${jobId}`)[0]).toEqual({ retry_count: 1 })
    } finally {
      await stop()
    }
  }, 60_000)

  it('fails the run as worker_lost once the retries are spent', async () => {
    const { member, runId } = await lost({ parts: ['a', 'b'], pauseMs: 60_000 }, ', retry_count = retry_limit')
    const stop = await restart()
    try {
      expect(await finalRun(member, runId, 45_000)).toMatchObject({ status: 'failed', error_code: 'worker_lost' })
    } finally {
      await stop()
    }
  }, 60_000)
})
