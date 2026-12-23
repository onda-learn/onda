import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { may, systemText } from '@/server/agents/definitions'
import { runTopic, type EndEvent, type TextBatch } from '@/server/agents/run-channel'
import { runAgent } from '@/server/agents/run'
import { stopRun } from '@/server/agents/start-run'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { followRun, joinBatches, type RunText } from '@/features/companion/run-stream'
import { finalRun, messagesOf, newThread, runOf, startRunOk, textParts, waitFor } from '@/tests/support/agents'
import { startFakeModel, type FakeModel, type FakeReply } from '@/tests/support/fake-model'
import { newCaller, service, signedOut, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// A run against a fake OpenAI-compatible endpoint, through the real AI SDK, and its private Broadcast channel.
const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
const FAKE_KEY = 'not-a-real-key'
const PROVIDER_TEXT = 'provider-secret-text'

let fake: FakeModel
let reply: (text: string) => FakeReply = () => ({})
const secrets: string[] = ['same reply', 'late reply', 'forged']
const lines: string[] = []
const logged = () => lines.join('\n')
const used: Caller[] = []
const member = async (state: Parameters<typeof newCaller>[0] = {}) => {
  const caller = await newCaller(state)
  used.push(caller)
  return caller
}

beforeAll(async () => {
  fake = await startFakeModel((request) => reply(request.body.messages.at(-1)!.content))
  for (const level of ['log', 'error', 'warn'] as const)
    vi.spyOn(console, level).mockImplementation((...a) => void lines.push(a.join(' ')))
})
beforeEach(() => {
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'openai-compatible:test-model')
  vi.stubEnv('ONDA_MODEL_BASE_URL', fake.baseUrl)
  vi.stubEnv('ONDA_MODEL_API_KEY', FAKE_KEY)
})
afterEach(async () => {
  vi.unstubAllEnvs()
  reply = () => ({})
  for (const caller of used.splice(0)) {
    await caller.client.removeAllChannels()
    await caller.client.realtime.disconnect()
  }
})
afterAll(async () => {
  vi.restoreAllMocks()
  await fake.close()
  await sql.end()
})

const stepsOf = (runId: string) => sql`select * from public.agent_run_steps where run_id = ${runId} order by position`
const statusOf = async (runId: string) =>
  (await service.from('agent_runs').select('status, error_code').eq('id', runId).single()).data
const attempt = (runId: string, extra: Partial<Parameters<typeof runAgent>[2]> = {}) =>
  runAgent(sql, runId, { retryCount: 0, retryLimit: 2, ...extra })
// A reply is chosen by the marker in the last member message.
const marked = (marker: string, then: FakeReply) => {
  const before = reply
  reply = (text) => (text.includes(marker) ? then : before(text))
  return `${marker} ${crypto.randomUUID()}`
}
const unique = (text: string) => `${text}-${crypto.randomUUID()}`

describe('a run through the real model path', () => {
  let stopWorker: () => Promise<void>
  beforeAll(async () => {
    stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop
  })
  afterAll(() => stopWorker())

  it('completes with a filled step, and the request carried the system text, the messages and the output limit', async () => {
    const who = await member()
    const answer = unique('answer')
    secrets.push(answer)
    const text = marked('plain', {
      parts: [answer.slice(0, 5), answer.slice(5)],
      model: 'answering-model',
      usage: { prompt: 21, completion: 6, cached: 8 },
    })
    const runId = await startRunOk(who, text)
    const run = await finalRun(who, runId)

    expect(run).toMatchObject({ status: 'completed', error_code: null })
    const messages = await messagesOf(who, run.conversation_id)
    expect(messages.map((m) => [m.role, m.content])).toEqual([
      ['user', textParts(text)],
      ['assistant', textParts(answer)],
    ])
    const [step] = await stepsOf(runId)
    expect(step).toMatchObject({
      kind: 'model_call',
      model_class: 'dialogue',
      model: 'answering-model',
      input_tokens: 21,
      output_tokens: 6,
      cached_input_tokens: 8,
      error_code: null,
    })
    expect(step!.started_at.getTime()).toBeLessThanOrEqual(step!.first_token_at.getTime())
    expect(step!.first_token_at.getTime()).toBeLessThanOrEqual(step!.ended_at.getTime())

    const [sent] = fake.requests.filter((r) => r.body.messages.some((m) => m.content === text))
    expect(sent!.body.max_tokens).toBe(may.maxOutputTokens)
    expect(sent!.body.messages).toEqual([
      { role: 'system', content: systemText(may) },
      { role: 'user', content: text },
    ])
    expect(sent!.authorization).toBe(`Bearer ${FAKE_KEY}`)
  })

  it('completes with zero counts when the provider reports no usage', async () => {
    const who = await member()
    const runId = await startRunOk(who, marked('nousage', { usage: null }))
    expect((await finalRun(who, runId)).status).toBe('completed')
    expect(await stepsOf(runId)).toMatchObject([{ input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 }])
  })

  it('fails with the limit code, and stores no message, when the provider cuts the reply at the limit', async () => {
    const who = await member()
    const runId = await startRunOk(who, marked('toolong', { parts: ['cut ', 'off'], finish: 'length' }))
    const run = await finalRun(who, runId)
    expect(run).toMatchObject({ status: 'failed', error_code: 'output_limit' })
    expect((await messagesOf(who, run.conversation_id)).map((m) => m.role)).toEqual(['user'])
    expect(await stepsOf(runId)).toHaveLength(1)
  })

  it('ends a stopped run as cancelled with the partial text', async () => {
    const who = await member()
    const runId = await startRunOk(who, marked('slow', { parts: ['one ', 'two ', 'three ', 'four'], pauseMs: 3000 }))
    await waitFor(async () => (await runOf(who, runId))?.status === 'running')
    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(await stopRun(who.client, runId)).toEqual({ success: true, data: null })
    const run = await finalRun(who, runId)
    expect(run).toMatchObject({ status: 'cancelled', error_code: null })
    expect((await messagesOf(who, run.conversation_id)).at(-1)).toMatchObject({
      role: 'assistant',
      content: textParts('one '),
    })
  })

  it.each([
    [401, 'model_unauthorized'],
    [404, 'model_not_found'],
    [400, 'model_bad_request'],
  ])('fails a run with no retry when the provider answers %i', async (status, code) => {
    const who = await member()
    const text = marked(`refuse${status}`, { status })
    const runId = await startRunOk(who, text)
    expect(await finalRun(who, runId)).toMatchObject({ status: 'failed', error_code: code })
    expect(fake.requests.filter((r) => r.body.messages.some((m) => m.content === text))).toHaveLength(1)
    expect(await stepsOf(runId)).toHaveLength(0)
  })

  it('retries a provider outage and completes when the retry succeeds', async () => {
    const who = await member()
    let calls = 0
    const text = marked('flaky', { parts: ['ok'] })
    const inner = reply
    reply = (t) => (t === text && calls++ === 0 ? { status: 500 } : inner(t))
    const runId = await startRunOk(who, text)
    expect(await finalRun(who, runId, 40_000)).toMatchObject({ status: 'completed' })
    expect(calls).toBe(2)
  })
})

describe('a provider failure on a run called directly', () => {
  it.each([
    [500, 'model_unavailable'],
    [429, 'model_rate_limited'],
  ])('retries after a %i while retries remain, then fails the run with %s', async (status, code) => {
    const who = await member()
    const { runId } = await newThread(who.id, { text: marked(`outage${status}`, { status }) })
    await expect(attempt(runId, { retryCount: 1 })).rejects.toMatchObject({ code, retryable: true })
    expect((await statusOf(runId))?.status).toBe('running')
    await attempt(runId, { retryCount: 2 })
    expect(await statusOf(runId)).toEqual({ status: 'failed', error_code: code })
  })

  it('times out a provider that never answers, retries, then fails the run', async () => {
    const who = await member()
    const { runId } = await newThread(who.id, { text: marked('hang', { hang: true }) })
    await expect(attempt(runId, { retryCount: 0, idleMs: 300 })).rejects.toMatchObject({ code: 'model_timeout' })
    await attempt(runId, { retryCount: 2, idleMs: 300 })
    expect(await statusOf(runId)).toEqual({ status: 'failed', error_code: 'model_timeout' })
  })

  it('fails a model of an unknown provider at once, and a missing base URL at once', async () => {
    const who = await member()
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'somewhere:model')
    const first = await newThread(who.id)
    await attempt(first.runId)
    expect(await statusOf(first.runId)).toEqual({ status: 'failed', error_code: 'unknown_provider' })
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'openai-compatible:model')
    vi.stubEnv('ONDA_MODEL_BASE_URL', '')
    const second = await newThread((await member()).id)
    await attempt(second.runId)
    expect(await statusOf(second.runId)).toEqual({ status: 'failed', error_code: 'provider_not_configured' })
  })
})

// --- the channel ---

type Listener = { texts: TextBatch[]; ends: EndEvent[]; status: Promise<string>; send: () => Promise<string> }
const NO_ACCESS = ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED']

async function listen(who: Caller, runId: string): Promise<Listener> {
  const texts: TextBatch[] = []
  const ends: EndEvent[] = []
  await who.client.realtime.setAuth()
  const channel = who.client
    .channel(runTopic(runId), { config: { private: true, broadcast: { ack: true } } })
    .on('broadcast', { event: 'text' }, ({ payload }) => texts.push(payload as TextBatch))
    .on('broadcast', { event: 'end' }, ({ payload }) => ends.push(payload as EndEvent))
    .on('broadcast', { event: 'forged' }, ({ payload }) => texts.push(payload as TextBatch))
  const status = new Promise<string>((resolve) =>
    channel.subscribe((s) => ['SUBSCRIBED', ...NO_ACCESS].includes(s) && resolve(s)),
  )
  return {
    texts,
    ends,
    status,
    send: async () =>
      channel.send({ type: 'broadcast', event: 'forged', payload: { attempt: 9, seq: 0, text: 'forged' } }),
  }
}

const longReply = (): FakeReply => ({
  parts: Array.from({ length: 8 }, (_, i) => `part-${i} ${'w'.repeat(150)} `),
  pauseMs: 100,
})

describe('the channel of a run', () => {
  it('delivers ordered batches and the end event to the owner, and nothing to anyone else', async () => {
    const owner = await member()
    const [other, admin, suspended] = await Promise.all([
      member(),
      member({ is_admin: true }),
      member({ status: 'suspended' }),
    ])
    const { runId, conversationId } = await newThread(owner.id, { text: marked('channel', longReply()) })

    const heard = await Promise.all([owner, other, admin, suspended, signedOut()].map((who) => listen(who, runId)))
    const [mine, ...rest] = heard
    expect(await mine!.status).toBe('SUBSCRIBED')
    for (const listener of rest) expect(NO_ACCESS).toContain(await listener.status)

    await attempt(runId)
    await waitFor(async () => mine!.ends.length > 0)
    await new Promise((resolve) => setTimeout(resolve, 500))

    const stored = (await messagesOf(owner, conversationId)).at(-1)!.content as { text: string }[]
    expect(mine!.texts.length).toBeGreaterThan(1)
    expect(mine!.texts.map((b) => b.seq)).toEqual(mine!.texts.map((_, i) => i))
    expect(mine!.texts.every((b) => b.attempt === 0)).toBe(true)
    expect(joinBatches(mine!.texts)).toBe(stored[0]!.text)
    expect(mine!.ends).toMatchObject([{ status: 'completed', errorCode: null }])
    for (const listener of rest) expect([listener.texts, listener.ends]).toEqual([[], []])
  })

  it('refuses a send from the browser, and no one receives it', async () => {
    const owner = await member()
    const { runId } = await newThread(owner.id)
    const mine = await listen(owner, runId)
    expect(await mine.status).toBe('SUBSCRIBED')
    expect(await mine.send()).not.toBe('ok')
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(mine.texts).toEqual([])
    const [row] = await sql`select count(*)::int as count from realtime.messages where topic = ${runTopic(runId)}`
    expect(row!.count).toBe(0)
  })

  it('reaches a member whose twin is allowed: the owner of a run that has ended still joins', async () => {
    const owner = await member()
    const { runId } = await newThread(owner.id, { run: { status: 'completed', finished_at: new Date().toISOString() } })
    expect(await (await listen(owner, runId)).status).toBe('SUBSCRIBED')
  })

  it('refuses a topic that is not a run id', async () => {
    const owner = await member()
    await owner.client.realtime.setAuth()
    const status = await new Promise<string>((resolve) =>
      owner.client
        .channel('agent-run:not-a-uuid', { config: { private: true } })
        .subscribe((s) => ['SUBSCRIBED', ...NO_ACCESS].includes(s) && resolve(s)),
    )
    expect(NO_ACCESS).toContain(status)
  })

  it('completes with the same stored message when every send fails', async () => {
    const owner = await member()
    const text = marked('failsend', { parts: ['same ', 'reply'] })
    const withSends = await newThread(owner.id, { text })
    await attempt(withSends.runId)
    const broken = await newThread((await member()).id, { text })
    const failing = new Proxy(sql, {
      apply: (target, self, args: [TemplateStringsArray]) =>
        String(args[0]?.[0]).includes('realtime.send')
          ? Promise.reject(new Error('down'))
          : Reflect.apply(target, self, args),
    })
    const started = Date.now()
    await runAgent(failing, broken.runId, { retryCount: 0, retryLimit: 2 })
    expect(Date.now() - started).toBeLessThan(5000)
    expect(await statusOf(broken.runId)).toEqual({ status: 'completed', error_code: null })
    const [a, b] = await Promise.all(
      [withSends, broken].map(
        async (t) =>
          (
            await service
              .from('agent_messages')
              .select('content')
              .eq('run_id', t.runId)
              .eq('role', 'assistant')
              .single()
          ).data,
      ),
    )
    expect(b).toEqual(a)
  })
})

describe('following a run in the browser', () => {
  const collect = async (stream: AsyncGenerator<RunText>, until: (r: RunText) => boolean = (r) => r.ended !== null) => {
    const seen: RunText[] = []
    for await (const update of stream) {
      seen.push(update)
      if (until(update)) break
    }
    return seen
  }

  it('yields the text as it arrives, then the stored message once the run has ended', async () => {
    const owner = await member()
    const { runId, conversationId } = await newThread(owner.id, { text: marked('follow', longReply()) })
    const following = collect(followRun(owner.client, runId))
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await attempt(runId)
    const seen = await following

    const stored = ((await messagesOf(owner, conversationId)).at(-1)!.content as { text: string }[])[0]!.text
    expect(seen.length).toBeGreaterThan(2)
    expect(seen.at(-1)).toEqual({ text: stored, ended: { status: 'completed', errorCode: null } })
    for (const [i, update] of seen.slice(0, -1).entries()) {
      expect(update.ended).toBeNull()
      expect(stored.startsWith(update.text)).toBe(true)
      if (i > 0) expect(update.text.length).toBeGreaterThan(seen[i - 1]!.text.length)
    }
  })

  it('yields the stored message once when it subscribes after the run ended', async () => {
    const owner = await member()
    const { runId, conversationId } = await newThread(owner.id, { text: marked('late', { parts: ['late ', 'reply'] }) })
    await attempt(runId)
    const seen = await collect(followRun(owner.client, runId))
    expect(seen).toEqual([{ text: 'late reply', ended: { status: 'completed', errorCode: null } }])
    expect((await messagesOf(owner, conversationId)).filter((m) => m.role === 'assistant')).toHaveLength(1)
  })

  it('shows the stored message once, with no duplicated text, after a dropped connection rejoins', async () => {
    const owner = await member()
    const { runId } = await newThread(owner.id, { text: marked('drop', { ...longReply(), pauseMs: 400 }) })
    const seen: RunText[] = []
    const following = (async () => {
      for await (const update of followRun(owner.client, runId)) {
        seen.push(update)
        if (update.ended) return
      }
    })()
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const running = attempt(runId)
    await waitFor(async () => seen.length > 0)
    await owner.client.realtime.disconnect()
    await running
    await owner.client.realtime.connect()
    await Promise.race([
      following,
      new Promise((_, fail) => setTimeout(() => fail(new Error('the follower never saw the end')), 20_000)),
    ])

    const final = seen.at(-1)!
    expect(final.ended).toEqual({ status: 'completed', errorCode: null })
    expect(final.text.match(/part-0 /g)).toHaveLength(1)
    expect(seen.filter((u) => u.ended)).toHaveLength(1)
  })
})

describe('the logs and the stored errors of these runs', () => {
  it('hold no key, prompt, reply or provider text', async () => {
    const stored = JSON.stringify(
      (await service.from('agent_runs').select('error_code, status').like('definition_hash', '%')).data,
    )
    for (const secret of [FAKE_KEY, PROVIDER_TEXT, ...secrets]) {
      expect(logged()).not.toContain(secret)
      expect(stored).not.toContain(secret)
    }
    for (const text of fake.requests
      .flatMap((r) => r.body.messages.map((m) => m.content))
      .filter((c) => /^[a-z0-9]+ [0-9a-f-]{36}$/.test(c)))
      expect(logged()).not.toContain(text)
    expect(logged()).toMatch(/code=model_unauthorized/)
  })
})
