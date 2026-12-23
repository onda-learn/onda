import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { agents } from '@/server/agents/definitions'
import { buildRequest } from '@/server/agents/request'
import { FIRST_MEETING_SKILL, startFirstMeeting } from '@/server/agents/start-run'
import { runAgent } from '@/server/agents/run'
import { agentRun, tidyUpJob } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun as waitFinal, scriptText, startRunOk } from '@/tests/support/agents'
import { insert, newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// The first meeting (E10-REQ-50 to 53). The database decides who is new: a member with no conversation outside lessons.
const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })

// The runs execute in this process, not on a worker: a worker here would take runs that other test files queue, and those files spy on their own model calls.
// A worker starts once only to create the queues, which the start functions and the tidy-up need.
beforeAll(async () => {
  await (await startWorker([tidyUpJob, agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop()
})
async function finalRun(who: Caller, runId: string) {
  await sql`delete from pgboss.job where name = 'agent-run' and data->>'runId' = ${runId}`
  await runAgent(sql, runId, { retryCount: 0, retryLimit: 0 })
  return waitFinal(who, runId)
}
beforeEach(() => void vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted'))
afterEach(() => void vi.unstubAllEnvs())
afterAll(async () => {
  await sql.end()
})

const rows = async (memberId: string) =>
  (await service.from('agent_messages').select('role, content, run_id').eq('member_id', memberId).order('seq')).data ??
  []
const memories = async (memberId: string) =>
  (
    (
      await service
        .from('companion_memories')
        .select('body')
        .eq('member_id', memberId)
        .eq('is_deleted', false)
        .order('created_at')
    ).data ?? []
  ).map((m) => m.body)

describe('starting the first meeting', () => {
  it('writes one greeting with no learner message, in the new conversation outside lessons, and queues no tidy-up', async () => {
    const who = await newCaller({ display_name: 'Lan' })
    const started = await startFirstMeeting(who.client)
    if (!started.success || !started.data) throw new Error('no meeting started')
    const run = await finalRun(who, started.data.runId)
    expect(run).toMatchObject({ status: 'completed', entry_skill: FIRST_MEETING_SKILL })

    const stored = await rows(who.id)
    expect(stored.map((m) => m.role)).toEqual(['assistant', 'tool', 'assistant'])
    const [conversation] = (
      await service.from('agent_conversations').select('lesson_id, agent_key').eq('member_id', who.id)
    ).data!
    expect(conversation).toEqual({ lesson_id: null, agent_key: 'may' })
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(await sql`select 1 from pgboss.job where name = 'tidy-up' and data->>'memberId' = ${who.id}`).toHaveLength(0)
  })

  it('starts one run when three tabs open at once, and nothing the next time', async () => {
    const who = await newCaller()
    const all = await Promise.all([
      startFirstMeeting(who.client),
      startFirstMeeting(who.client),
      startFirstMeeting(who.client),
    ])
    const started = all.flatMap((r) => (r.success && r.data ? [r.data.runId] : []))
    expect(started).toHaveLength(1)
    await finalRun(who, started[0]!)
    expect(await startFirstMeeting(who.client)).toEqual({ success: true, data: null })
    expect(
      (await rows(who.id)).filter(
        (m) =>
          m.role === 'assistant' &&
          Array.isArray(m.content) &&
          m.content.some((p: { type: string }) => p.type === 'text'),
      ),
    ).toHaveLength(1)
  })

  it('never starts again after a failed greeting, or when the learner has a conversation outside lessons', async () => {
    const failed = await newCaller()
    const first = await startFirstMeeting(failed.client)
    if (!first.success || !first.data) throw new Error('no meeting started')
    await finalRun(failed, first.data.runId)
    await service.from('agent_messages').delete().eq('member_id', failed.id)
    expect(await startFirstMeeting(failed.client)).toEqual({ success: true, data: null })

    const talked = await newCaller()
    await insert('agent_conversations', { member_id: talked.id, agent_key: 'may' })
    expect(await startFirstMeeting(talked.client)).toEqual({ success: true, data: null })
  })

  it('starts nothing for a learner who has already finished an activity, and creates no conversation for them', async () => {
    const who = await newCaller()
    const [activity] = (await service.from('lesson_activities').select('id, lesson_id').limit(1)).data ?? []
    if (!activity) throw new Error('the seed holds no activity')
    await insert('activity_progress', { member_id: who.id, activity_id: activity.id, lesson_id: activity.lesson_id })
    expect(await startFirstMeeting(who.client)).toEqual({ success: true, data: null })
    expect((await service.from('agent_conversations').select('id').eq('member_id', who.id)).data).toEqual([])
  })

  it('refuses a suspended member', async () => {
    const suspended = await newCaller({ status: 'suspended' })
    expect(await startFirstMeeting(suspended.client)).toEqual({ success: false, error: 'forbidden' })
  })

  it('starts nothing with no model configured', async () => {
    vi.stubEnv('ONDA_MODEL_DIALOGUE', '')
    const who = await newCaller()
    expect(await startFirstMeeting(who.client)).toEqual({ success: false, error: 'no_model' })
    expect((await service.from('agent_conversations').select('id').eq('member_id', who.id)).data).toEqual([])
  })
})

describe('the two questions', () => {
  it('keeps one memory for each answer, and the skill stays in the request of every later turn', async () => {
    const who = await newCaller({ display_name: 'Lan' })
    const started = await startFirstMeeting(who.client)
    if (!started.success || !started.data) throw new Error('no meeting started')
    await finalRun(who, started.data.runId)
    expect(await memories(who.id)).toEqual([])

    const work = `Works in logistics ${crypto.randomUUID().slice(0, 8)}`
    const goal = `Wants to give clearer feedback ${crypto.randomUUID().slice(0, 8)}`
    await finalRun(
      who,
      await startRunOk(
        who,
        scriptText({
          tools: [{ name: 'remember', input: { text: work } }],
          reply: 'What do you want to get better at?',
        }),
        { context: { step: 'home', language: 'en' } },
      ),
    )
    expect(await memories(who.id)).toEqual([work])
    await finalRun(
      who,
      await startRunOk(
        who,
        scriptText({ tools: [{ name: 'remember', input: { text: goal } }], reply: 'Good. I will keep that in mind.' }),
        { context: { step: 'home', language: 'en' } },
      ),
    )
    expect(await memories(who.id)).toEqual([work, goal])

    // Every turn after the greeting still carries the meeting's instructions: the loaded skill is part of the conversation.
    // The request of the next turn is built from the stored conversation: the loaded skill is in it, ahead of the learner's messages.
    const stored =
      (await service.from('agent_messages').select('role, content, context').eq('member_id', who.id).order('seq'))
        .data ?? []
    const request = buildRequest(agents.may!, stored)
    expect(request.messages.findIndex((m) => m.role === 'tool' && m.content.startsWith('SKILL: First meeting'))).toBe(1)
    expect(request.messages.filter((m) => m.role === 'user')).toHaveLength(2)
  })

  it('moves the tidy-up after an answer, as after any learner message', async () => {
    const who = await newCaller()
    const started = await startFirstMeeting(who.client)
    if (!started.success || !started.data) throw new Error('no meeting started')
    await finalRun(who, started.data.runId)
    await finalRun(
      who,
      await startRunOk(who, scriptText({ reply: 'And what do you want to get better at?' }), {
        context: { step: 'home', language: 'en' },
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(await sql`select 1 from pgboss.job where name = 'tidy-up' and data->>'memberId' = ${who.id}`).toHaveLength(1)
  })
})
