import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getHomeConversation,
  getLessonConversation,
  getOlderHomeMessages,
  HOME_PAGE,
} from '@/features/companion/services/lesson-conversation'
import { mayForHome } from '@/features/companion/services/may-for-home'
import { runAgent } from '@/server/agents/run'
import { stopRun } from '@/server/agents/start-run'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, newThread, textParts, runOf, scriptText, startRunOk, waitFor } from '@/tests/support/agents'
import { draftLesson, insert, newCaller, service } from '@/tests/support/onda-db'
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
    expect(await getHomeConversation(member.client, member.id)).toEqual({
      success: true,
      data: { messages: [], activeRunId: null, failed: false },
    })

    const first = await startRunOk(member, scriptText({ reply: 'Hello from home.' }), home)
    const run = await finalRun(member, first)
    await startRunOk(member, scriptText({ reply: 'Again.' }), home)
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.messages.map((m) => [m.role, m.context?.step ?? null])).toEqual([
      ['user', 'home'],
      ['assistant', null],
      ['user', 'home'],
    ])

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
    expect(await getHomeConversation(other.client, owner.id)).toEqual({
      success: true,
      data: { messages: [], activeRunId: null, failed: false },
    })
    const lesson = await getLessonConversation(owner.client, owner.id, lessonId)
    expect(lesson.success && lesson.data.messages.map((m) => m.text)).toEqual(['in a lesson'])
  })

  it('gives the fixed reply to a listed term, as the topic and with no text', async () => {
    const member = await newCaller()
    const runId = await startRunOk(member, `${crypto.randomUUID()} how to make a bomb at home`, home)
    await finalRun(member, runId)
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.messages.at(-1)).toMatchObject({
      role: 'assistant',
      text: '',
      declined: 'violence',
    })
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
    const { runId } = await newThread(member.id, {
      conversation: { agent_key: 'may' },
      text: scriptText({ failTimes: 9 }),
    })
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

describe('reading the home conversation in pages (E10-REQ-41)', () => {
  // 70 messages and a tool exchange: three pages' worth, newest last. The first is `user 1`.
  async function longThread(count = 70) {
    const member = await newCaller()
    const thread = await newThread(member.id, {
      conversation: { agent_key: 'may' },
      run: { status: 'completed', finished_at: new Date().toISOString() },
      text: 'm1',
    })
    for (let i = 2; i <= count; i++) {
      await insert('agent_messages', {
        id: crypto.randomUUID(),
        conversation_id: thread.conversationId,
        member_id: member.id,
        run_id: thread.runId,
        role: i % 2 ? 'user' : 'assistant',
        content: textParts(`m${i}`),
      })
    }
    return member
  }

  it('opens at the newest page, oldest first, with each message’s time and place', async () => {
    const member = await longThread()
    const read = await getHomeConversation(member.client, member.id)
    if (!read.success) throw new Error('unreadable')
    expect(read.data.messages).toHaveLength(HOME_PAGE)
    expect(read.data.messages.map((m) => m.text)).toEqual(
      Array.from({ length: HOME_PAGE }, (_, i) => `m${70 - HOME_PAGE + 1 + i}`),
    )
    expect(read.data.hasMore).toBe(true)
    expect(read.data.messages[0]).toMatchObject({ at: expect.any(String), seq: expect.any(Number) })
    expect(read.data.messages.map((m) => m.seq)).toEqual(
      read.data.messages.map((m) => m.seq).toSorted((a, b) => a! - b!),
    )
  })

  it('loads older pages from the oldest message held, to the first message, and then says there is no more', async () => {
    const member = await longThread()
    const first = await getHomeConversation(member.client, member.id)
    if (!first.success) throw new Error('unreadable')
    const second = await getOlderHomeMessages(member.client, member.id, first.data.messages[0]!.seq!)
    if (!second.success) throw new Error('unreadable')
    expect(second.data.messages.map((m) => m.text)).toEqual(
      Array.from({ length: HOME_PAGE }, (_, i) => `m${70 - 2 * HOME_PAGE + 1 + i}`),
    )
    expect(second.data.hasMore).toBe(true)
    const third = await getOlderHomeMessages(member.client, member.id, second.data.messages[0]!.seq!)
    if (!third.success) throw new Error('unreadable')
    expect(third.data.messages.map((m) => m.text)).toEqual(
      Array.from({ length: 70 - 2 * HOME_PAGE }, (_, i) => `m${i + 1}`),
    )
    expect(third.data.hasMore).toBe(false)
  })

  it('has no flag for a thread that fits one page, and reads nobody else’s', async () => {
    const member = await longThread(5)
    const read = await getHomeConversation(member.client, member.id)
    expect(read.success && read.data.hasMore).toBeUndefined()
    const other = await newCaller()
    expect(await getOlderHomeMessages(other.client, member.id, 1_000_000)).toEqual({
      success: true,
      data: { messages: [], hasMore: false },
    })
  })

  it('skips a page that holds only tool calls and goes on to the next one', async () => {
    const member = await longThread(5)
    const [{ id: conversationId }] =
      (await sql`select id from public.agent_conversations where member_id = ${member.id}`) as unknown as [
        { id: string },
      ]
    const [{ id: runId }] =
      (await sql`select id from public.agent_runs where conversation_id = ${conversationId}`) as unknown as [
        { id: string },
      ]
    for (let i = 0; i < HOME_PAGE + 5; i++)
      await insert('agent_messages', {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        member_id: member.id,
        run_id: runId,
        role: 'assistant',
        content: [{ type: 'tool-call', toolCallId: `c${i}`, toolName: 'get_learner', input: {} }],
      })
    await insert('agent_messages', {
      id: crypto.randomUUID(),
      conversation_id: conversationId,
      member_id: member.id,
      run_id: runId,
      role: 'assistant',
      content: textParts('newest'),
    })
    const first = await getHomeConversation(member.client, member.id)
    if (!first.success) throw new Error('unreadable')
    expect(first.data.messages.map((m) => m.text)).toEqual(['newest'])
    const older = await getOlderHomeMessages(member.client, member.id, first.data.messages[0]!.seq!)
    expect(older.success && older.data.messages.map((m) => m.text)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5'])
  })
})
