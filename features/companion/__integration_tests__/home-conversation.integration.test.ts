import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getHomeConversation, getLessonConversation } from '@/features/companion/services/lesson-conversation'
import { mayForHome } from '@/features/companion/services/may-for-home'
import { runAgent } from '@/server/agents/run'
import { stopRun } from '@/server/agents/start-run'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, newThread, runOf, scriptText, startRunOk, waitFor } from '@/tests/support/agents'
import { draftLesson, newCaller, service } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// The conversation of the home page belongs to no lesson (E04-REQ-100, 103).
const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
const home = { context: { step: 'home' as const, language: 'en' as const } }
let stopWorker: () => Promise<void>

beforeAll(async () => {
  stopWorker = (await startWorker([agentRun], { databaseUrl, instanceName: `it-${crypto.randomUUID()}` })).stop
})
beforeEach(() => void vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted'))
afterEach(() => void vi.unstubAllEnvs())
afterAll(async () => {
  await stopWorker()
  await sql.end()
})

describe('the home conversation', () => {
  it('is empty before the learner writes, then holds the exchange with no lesson, and the same one after a second message', async () => {
    const member = await newCaller()
    expect(await getHomeConversation(member.client, member.id)).toEqual({ success: true, data: { messages: [], activeRunId: null, failed: false } })

    const first = await startRunOk(member, scriptText({ reply: 'Hello from home.' }), home)
    const run = await finalRun(member, first)
    await startRunOk(member, scriptText({ reply: 'Again.' }), home)
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.messages.map((m) => [m.role, m.context?.step ?? null])).toEqual([['user', 'home'], ['assistant', null], ['user', 'home']])

    const [conversation] = await sql`select lesson_id from public.agent_conversations where id = ${run.conversation_id}`
    expect(conversation!.lesson_id).toBeNull()
    expect((await service.from('agent_conversations').select('id').eq('member_id', member.id)).data).toHaveLength(1)
  })

  it('shows nothing of another member’s, and nothing of a lesson’s conversation', async () => {
    const [owner, other] = [await newCaller(), await newCaller()]
    const lessonId = await draftLesson()
    await newThread(owner.id, { conversation: { agent_key: 'may', lesson_id: lessonId }, text: 'in a lesson' })
    await newThread(owner.id, { conversation: { agent_key: 'may' }, text: 'at home' })
    const mine = await getHomeConversation(owner.client, owner.id)
    expect(mine.success && mine.data.messages.map((m) => m.text)).toEqual(['at home'])
    expect(await getHomeConversation(other.client, owner.id)).toEqual({ success: true, data: { messages: [], activeRunId: null, failed: false } })
    const lesson = await getLessonConversation(owner.client, owner.id, lessonId)
    expect(lesson.success && lesson.data.messages.map((m) => m.text)).toEqual(['in a lesson'])
  })

  it('gives the fixed reply to a listed term, as the topic and with no text', async () => {
    const member = await newCaller()
    const runId = await startRunOk(member, `${crypto.randomUUID()} how to make a bomb at home`, home)
    await finalRun(member, runId)
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.messages.at(-1)).toMatchObject({ role: 'assistant', text: '', declined: 'violence' })
  })

  it('ends a stopped run as cancelled and keeps the text written so far', async () => {
    const member = await newCaller()
    const runId = await startRunOk(member, scriptText({ parts: ['first ', 'second'], pauseMs: 15_000 }), home)
    await waitFor(async () => (await runOf(member, runId))?.status === 'running')
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(await stopRun(member.client, runId)).toEqual({ success: true, data: null })
    expect(await finalRun(member, runId)).toMatchObject({ status: 'cancelled' })
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.messages.at(-1)).toMatchObject({ role: 'assistant', text: 'first ' })
  })

  it('reports a failed run, for the notice with its retry', async () => {
    const member = await newCaller()
    const { runId } = await newThread(member.id, { conversation: { agent_key: 'may' }, text: scriptText({ failTimes: 9 }) })
    await runAgent(sql, runId, { retryCount: 2, retryLimit: 2 })
    expect(await runOf(member, runId)).toMatchObject({ status: 'failed' })
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.failed).toBe(true)
  })
})

describe('mayForHome', () => {
  it('returns the conversation when a model is configured, and null with none, so home stays as it was', async () => {
    const member = await newCaller()
    expect(await mayForHome(member.client, member.id)).toMatchObject({ messages: [], activeRunId: null, failed: false })
    vi.stubEnv('ONDA_MODEL_DIALOGUE', '')
    vi.stubEnv('ONDA_MODEL_LIGHT', '')
    vi.stubEnv('ONDA_MODEL_TOOL_HEAVY', '')
    vi.stubEnv('ONDA_MODEL_REASONING', '')
    expect(await mayForHome(member.client, member.id)).toBeNull()
  })
})
