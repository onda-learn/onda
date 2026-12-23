import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { OPENING_SKILL, startOpener } from '@/server/agents/start-run'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { newConversation, newRun, finalRun, scriptText, textParts } from '@/tests/support/agents'
import { insert, newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// Mây speaks first (E10-REQ-42). The clock is the stored time of the last message: the database decides what a day is.
const databaseUrl = localStack().dbUrl
const sql = postgres(databaseUrl, { max: 4 })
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

const DAY = 24 * 60 * 60 * 1000
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

// A home conversation whose last message was written `age` ago, in a finished run. The text is a script for the scripted model.
async function conversationWith(
  who: Caller,
  age: number,
  text = scriptText({ reply: 'Welcome back. Shall we pick up where you stopped?' }),
) {
  const conversationId = await newConversation(who.id, { agent_key: 'may' })
  const runId = await newRun(who.id, conversationId, { status: 'completed', finished_at: ago(age) })
  await insert('agent_messages', {
    id: crypto.randomUUID(),
    conversation_id: conversationId,
    member_id: who.id,
    run_id: runId,
    role: 'user',
    content: textParts(text),
    context: { step: 'home', language: 'en' },
    created_at: ago(age),
  })
  return conversationId
}
const rows = async (conversationId: string) =>
  (
    await service
      .from('agent_messages')
      .select('role, content, run_id')
      .eq('conversation_id', conversationId)
      .order('seq')
  ).data ?? []

describe('the opening line of the home conversation', () => {
  it('starts nothing for a learner with no conversation, and for a conversation with no message', async () => {
    const who = await newCaller()
    expect(await startOpener(who.client, 'UTC')).toEqual({ success: true, data: null })
    await newConversation(who.id, { agent_key: 'may' })
    expect(await startOpener(who.client, 'UTC')).toEqual({ success: true, data: null })
  })

  it('starts nothing when the last message is from today', async () => {
    const who = await newCaller()
    await conversationWith(who, 1000)
    expect(await startOpener(who.client, 'UTC')).toEqual({ success: true, data: null })
  })

  it('writes one assistant message on a later day, stores no learner message, and writes none the second time', async () => {
    const who = await newCaller()
    const conversationId = await conversationWith(who, 2 * DAY)
    const started = await startOpener(who.client, 'UTC')
    if (!started.success || !started.data) throw new Error('no opener started')
    const run = await finalRun(who, started.data.runId)
    expect(run).toMatchObject({ status: 'completed', entry_skill: OPENING_SKILL })

    const stored = await rows(conversationId)
    expect(stored.filter((m) => m.role === 'user')).toHaveLength(1)
    const written = stored.filter((m) => m.run_id === started.data!.runId)
    expect(written.map((m) => m.role)).toEqual(['assistant', 'tool', 'assistant'])
    expect(written.at(-1)!.content).toEqual(textParts('Welcome back. Shall we pick up where you stopped?'))

    // Closed and opened again, the same day.
    expect(await startOpener(who.client, 'UTC')).toEqual({ success: true, data: null })
    expect(await rows(conversationId)).toHaveLength(stored.length)
  })

  it('gives the opening run no write tool, so it stores no memory', async () => {
    const who = await newCaller()
    await conversationWith(
      who,
      2 * DAY,
      scriptText({ tools: [{ name: 'remember', input: { text: 'Leads a team of five' } }], reply: 'Welcome back.' }),
    )
    const started = await startOpener(who.client, 'UTC')
    if (!started.success || !started.data) throw new Error('no opener started')
    await finalRun(who, started.data.runId)
    expect((await service.from('companion_memories').select('id').eq('member_id', who.id)).data).toEqual([])
  })

  it('refuses a zone that is not an IANA name', async () => {
    const who = await newCaller()
    await conversationWith(who, 2 * DAY)
    expect(await startOpener(who.client, 'Not/AZone')).toEqual({ success: false, error: 'invalid' })
  })

  it('starts one run when two tabs open at once', async () => {
    const who = await newCaller()
    const conversationId = await conversationWith(who, 2 * DAY)
    const [a, b, c] = await Promise.all([
      startOpener(who.client, 'UTC'),
      startOpener(who.client, 'UTC'),
      startOpener(who.client, 'UTC'),
    ])
    const started = [a, b, c].flatMap((r) => (r.success && r.data ? [r.data.runId] : []))
    expect(started).toHaveLength(1)
    await finalRun(who, started[0]!)
    expect(
      (await rows(conversationId)).filter(
        (m) =>
          m.role === 'assistant' &&
          Array.isArray(m.content) &&
          m.content.some((p: { type: string }) => p.type === 'text'),
      ),
    ).toHaveLength(1)
  })

  it('starts nothing while a run is open', async () => {
    const who = await newCaller()
    const conversationId = await conversationWith(who, 2 * DAY)
    await newRun(who.id, conversationId, { status: 'running' })
    expect(await startOpener(who.client, 'UTC')).toEqual({ success: true, data: null })
  })

  it('queues no tidy-up', async () => {
    const who = await newCaller()
    await conversationWith(who, 2 * DAY)
    const started = await startOpener(who.client, 'UTC')
    if (!started.success || !started.data) throw new Error('no opener started')
    await finalRun(who, started.data.runId)
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(await sql`select 1 from pgboss.job where name = 'tidy-up' and data->>'memberId' = ${who.id}`).toHaveLength(0)
  })
})
