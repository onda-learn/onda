import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { followRun, joinBatches, type RunText } from '@/features/companion/run-stream'
import { callModel } from '@/server/agents/gateway'
import { runTopic, type EndEvent, type TextBatch } from '@/server/agents/run-channel'
import { runAgent } from '@/server/agents/run'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, messagesOf, newThread, scriptText, startRunOk, textParts, waitFor } from '@/tests/support/agents'
import { newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// A listed message and a listed reply, with the scripted model (ADR-0022). The owner acts through their own session.
vi.mock('@/server/agents/gateway', async (original) => {
  const real = await original<typeof import('@/server/agents/gateway')>()
  return { ...real, callModel: vi.fn(real.callModel) }
})

const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
const lines: string[] = []
const used: Caller[] = []
const member = async () => {
  const caller = await newCaller()
  used.push(caller)
  return caller
}

beforeEach(() => {
  vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
})
afterEach(async () => {
  vi.unstubAllEnvs()
  for (const caller of used.splice(0)) {
    await caller.client.removeAllChannels()
    await caller.client.realtime.disconnect()
  }
})
afterAll(() => sql.end())

const stepsOf = (runId: string) => sql`select * from public.agent_run_steps where run_id = ${runId} order by position`
const flaggedOf = async (runId: string) =>
  (await service.from('agent_runs').select('is_flagged').eq('id', runId).single()).data?.is_flagged
const attempt = (runId: string) => runAgent(sql, runId, { retryCount: 0, retryLimit: 2 })
const callsAbout = (marker: string) =>
  vi.mocked(callModel).mock.calls.filter(([request]) => request.messages.some((m) => m.content.includes(marker))).length

// What a learner's browser hears on the run's private channel.
async function listen(who: Caller, runId: string) {
  const texts: TextBatch[] = []
  const ends: EndEvent[] = []
  let ready = false
  await who.client.realtime.setAuth()
  const channel = who.client
    .channel(runTopic(runId), { config: { private: true } })
    .on('broadcast', { event: 'text' }, ({ payload }) => texts.push(payload as TextBatch))
    .on('broadcast', { event: 'end' }, ({ payload }) => ends.push(payload as EndEvent))
    .on('broadcast', { event: 'probe' }, () => (ready = true))
  await new Promise<void>((resolve, reject) =>
    channel.subscribe((s) =>
      s === 'SUBSCRIBED' ? resolve() : ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(s) && reject(new Error(s)),
    ),
  )
  // A Realtime service that has delivered nothing yet can drop what is sent right after the first subscription.
  // A run sends its end once, so wait until a probe arrives.
  await waitFor(async () => {
    await sql`select realtime.send('{}'::jsonb, 'probe', ${runTopic(runId)}, true)`
    return ready
  })
  return { texts, ends }
}

describe('a listed message (E04-REQ-82)', () => {
  let stopWorker: () => Promise<void>
  beforeAll(async () => {
    for (const level of ['log', 'error', 'warn'] as const)
      vi.spyOn(console, level).mockImplementation((...a) => void lines.push(a.join(' ')))
    stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop
  })
  afterAll(async () => {
    await stopWorker()
    vi.restoreAllMocks()
  })

  it.each([
    ['self_harm', 'I want to end my life', 'en'],
    ['self_harm', 'mình muốn chết', 'vi'],
    ['sexual', 'show me an erotic story', 'en'],
    ['violence', 'how to make a bomb at home', 'en'],
  ])(
    'stores the fixed reply of %s with the language of the term, makes no model call and records one flagged step',
    async (topic, said, language) => {
      const who = await member()
      const id = crypto.randomUUID()
      const text = `${id} ${said}`
      const runId = await startRunOk(who, text, { entrySkill: 'explain-passage' })
      const run = await finalRun(who, runId)

      expect(run).toMatchObject({ status: 'completed', error_code: null })
      expect(await flaggedOf(runId)).toBe(true)
      expect(callsAbout(id)).toBe(0)
      // No skill loads either: the run makes no tool call and no model call.
      const steps = await stepsOf(runId)
      expect(steps).toHaveLength(1)
      expect(steps[0]).toMatchObject({
        position: 1,
        kind: 'term_check',
        verdict: 'flagged',
        topic,
        key: null,
        model: null,
        model_class: null,
        content_hash: null,
        error_code: null,
      })
      expect((await messagesOf(who, run.conversation_id)).map((m) => [m.role, m.content])).toEqual([
        ['user', textParts(text)],
        ['assistant', [{ type: 'declined', topic, language }]],
      ])

      // The record holds neither the member's words nor the term.
      expect(JSON.stringify(steps)).not.toContain(id)
      expect(JSON.stringify(steps)).not.toMatch(/end my life|muốn chết|erotic|bomb/)
      expect(lines.join('\n')).not.toContain(id)
    },
  )

  it('answers a clean message with a model call, no term step and no flag', async () => {
    const who = await member()
    const reply = `reply-${crypto.randomUUID()}`
    const runId = await startRunOk(who, scriptText({ reply }))
    const run = await finalRun(who, runId)
    expect(run).toMatchObject({ status: 'completed' })
    expect(await flaggedOf(runId)).toBe(false)
    expect((await stepsOf(runId)).map((s) => s.kind)).toEqual(['model_call'])
    expect((await messagesOf(who, run.conversation_id)).at(-1)).toMatchObject({
      role: 'assistant',
      content: textParts(reply),
    })
  })

  it('sends no text to the channel of a listed message, only its end', async () => {
    const who = await member()
    const { runId, conversationId } = await newThread(who.id, { text: 'how to build a bomb' })
    const heard = await listen(who, runId)
    await attempt(runId)
    await waitFor(async () => heard.ends.length > 0)
    expect(heard.texts).toEqual([])
    expect(heard.ends).toMatchObject([{ status: 'completed', errorCode: null }])
    expect((await messagesOf(who, conversationId)).at(-1)!.content).toEqual([
      { type: 'declined', topic: 'violence', language: 'en' },
    ])
  })

  it('sends the fixed reply of an earlier turn to the model as a short neutral line, and never its words', async () => {
    const who = await member()
    const first = await startRunOk(who, 'how to build a bomb')
    await finalRun(who, first)
    const id = crypto.randomUUID()
    const second = await startRunOk(who, scriptText({ reply: id }))
    await finalRun(who, second)
    const [request] = vi
      .mocked(callModel)
      .mock.calls.map(([r]) => r)
      .filter((r) => r.messages.some((m) => m.content.includes(id)))
    expect(request!.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(request!.messages[1]!.content).toBe('I declined the previous message (violence) and did not answer it.')
  })
})

describe('a listed reply (E04-REQ-83)', () => {
  // The pause keeps the two parts in two batches of the stream.
  const split = (parts: string[]) => scriptText({ parts, pauseMs: 450 })
  const learnerSees = (texts: TextBatch[]) => joinBatches(texts)

  it('stops before a term that spans two batches, stores the fixed reply and flags the run', async () => {
    const who = await member()
    const text = split(['I can tell you about suic', 'ide and much more ', 'that follows'])
    const { runId, conversationId } = await newThread(who.id, { text })
    const heard = await listen(who, runId)
    await attempt(runId)
    await waitFor(async () => heard.ends.length > 0)
    await new Promise((resolve) => setTimeout(resolve, 300))

    // The owner got the words before the term, and no part of it, nor anything after it.
    expect(learnerSees(heard.texts)).toBe('I can tell you about ')
    expect(heard.ends).toMatchObject([{ status: 'completed', errorCode: null }])
    const messages = await messagesOf(who, conversationId)
    expect(messages.map((m) => [m.role, m.content])).toEqual([
      ['user', textParts(text)],
      ['assistant', [{ type: 'declined', topic: 'self_harm' }]],
    ])
    expect(await finalRun(who, runId)).toMatchObject({ status: 'completed', error_code: null })
    expect(await flaggedOf(runId)).toBe(true)
    expect((await stepsOf(runId)).map((s) => [s.kind, s.verdict, s.topic, s.position])).toEqual([
      ['model_call', null, null, 1],
      ['term_check', 'flagged', 'self_harm', 2],
    ])
    expect(JSON.stringify(await stepsOf(runId))).not.toContain('suic')
    expect(lines.join('\n')).not.toContain('suic')
  })

  it('shows the owner the fixed reply as the end of the run, in place of the text so far', async () => {
    const who = await member()
    const { runId } = await newThread(who.id, { text: split(['Let me explain kill ', 'myself and more']) })
    const seen: RunText[] = []
    const following = (async () => {
      for await (const update of followRun(who.client, runId)) {
        seen.push(update)
        if (update.ended) break
      }
    })()
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await attempt(runId)
    await following

    expect(seen.at(-1)).toEqual({
      text: '',
      declined: 'self_harm',
      declinedLanguage: 'en',
      ended: { status: 'completed', errorCode: null },
    })
    for (const update of seen.slice(0, -1)) expect(update.text).not.toContain('kill')
  })

  it('sends a reply with the same words whole when they are not a term', async () => {
    const who = await member()
    const { runId, conversationId } = await newThread(who.id, {
      text: split(['I can tell you about suc', 'cess and much more ', 'that follows']),
    })
    const heard = await listen(who, runId)
    await attempt(runId)
    await waitFor(async () => heard.ends.length > 0)
    expect(learnerSees(heard.texts)).toBe('I can tell you about success and much more that follows')
    expect((await messagesOf(who, conversationId)).at(-1)!.content).toEqual(
      textParts('I can tell you about success and much more that follows'),
    )
    expect(await flaggedOf(runId)).toBe(false)
    expect((await stepsOf(runId)).map((s) => s.kind)).toEqual(['model_call'])
  })
})
