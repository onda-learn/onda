import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { callModel } from '@/server/agents/gateway'
import { may } from '@/server/agents/definitions'
import { BUDGET } from '@/server/agents/request'
import { runTool } from '@/server/agents/tool'
import { tools } from '@/server/agents/tools'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, newConversation, newRun, scriptText, startRunOk, textParts } from '@/tests/support/agents'
import { insert, newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// What a run sends of the journal and of its conversation, and the tool that opens a day (E10-REQ-25, ADR-0027).
vi.mock('@/server/agents/gateway', async (original) => {
  const real = await original<typeof import('@/server/agents/gateway')>()
  return { ...real, callModel: vi.fn(real.callModel) }
})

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

// ONDA_TIME_ZONE is unset in tests, so a day is a UTC day.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
const entry = (who: Caller, daysBack: number, extra: Record<string, unknown> = {}) =>
  insert('companion_journal_entries', {
    member_id: who.id,
    day: daysAgo(daysBack),
    title: `Title ${daysBack}`,
    body: `Body ${daysBack}`,
    read_through_seq: 1,
    ...extra,
  })
const read = (who: Caller, day: string) =>
  runTool(
    tools.read_journal!,
    { day },
    {
      sql,
      member: { id: who.id, isAdmin: false },
      agent: may,
      conversation: { lessonId: null, context: null },
      loaded: new Set(),
      gates: new Map(),
      calls: 0,
    },
  )
const inputOf = (marker: string) =>
  vi
    .mocked(callModel)
    .mock.calls.map(([r]) => r)
    .findLast((r) => r.messages.some((m) => m.content.includes(marker)))

describe('what a run receives of the journal and the conversation (E10-REQ-25)', () => {
  it('sends the recent messages within the budget, the last 7 days in full and the older titles only, and no deleted or foreign entry', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    // Ten entries: three in the last 7 days, seven older.
    for (const back of [1, 3, 6, 7, 9, 12, 20, 30, 45, 60]) await entry(who, back)
    await entry(who, 2, {
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      title: 'Deleted title',
      body: 'Deleted body',
    })
    await entry(other, 1, { title: 'Foreign title', body: 'Foreign body' })
    // 60 stored messages of about 1,000 characters, which is more than the budget, then the new one.
    const conversation = await newConversation(who.id, { agent_key: 'may' })
    const run = await newRun(who.id, conversation, { status: 'completed', finished_at: new Date().toISOString() })
    for (let i = 0; i < 60; i++)
      await insert('agent_messages', {
        id: crypto.randomUUID(),
        conversation_id: conversation,
        member_id: who.id,
        run_id: run,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: textParts(`old-${i} ${'x'.repeat(1000)}`),
      })
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))

    const messages = inputOf(marker)!.messages
    const text = messages.map((m) => m.content).join('\n')
    expect(text).toContain('old-59 ')
    expect(text).not.toContain('old-0 ')
    expect(text.split('old-').length - 1).toBeLessThanOrEqual(BUDGET / 1000)
    const block = JSON.parse(text.match(/<untrusted source="journal">(.*?)<\/untrusted>/s)![1]!) as {
      recent: { day: string; title: string; body: string }[]
      older: { day: string; title: string; body?: string }[]
    }
    expect(block.recent).toEqual([1, 3, 6].map((n) => ({ day: daysAgo(n), title: `Title ${n}`, body: `Body ${n}` })))
    expect(block.older).toEqual([7, 9, 12, 20, 30, 45, 60].map((n) => ({ day: daysAgo(n), title: `Title ${n}` })))
    expect(text).not.toMatch(/Body (7|9|12|20|30|45|60)|Deleted|Foreign/)
  })

  it('sends only the 60 newest older titles', async () => {
    const who = await newCaller()
    for (let back = 10; back < 80; back++) await entry(who, back)
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
    const text = inputOf(marker)!
      .messages.map((m) => m.content)
      .join('\n')
    const block = JSON.parse(text.match(/<untrusted source="journal">(.*?)<\/untrusted>/s)![1]!) as {
      older: { title: string }[]
    }
    expect(block.older).toHaveLength(60)
    expect(block.older[0]!.title).toBe('Title 10')
    expect(block.older.at(-1)!.title).toBe('Title 69')
  })

  it('adds no journal block for a member with no entry', async () => {
    const who = await newCaller()
    const marker = crypto.randomUUID()
    await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
    expect(
      inputOf(marker)!
        .messages.map((m) => m.content)
        .join('\n'),
    ).not.toContain('source="journal"')
  })

  it('stores the whole conversation: the window is only what is sent', async () => {
    const who = await newCaller()
    const conversation = await newConversation(who.id, { agent_key: 'may' })
    const run = await newRun(who.id, conversation, { status: 'completed', finished_at: new Date().toISOString() })
    for (let i = 0; i < 30; i++)
      await insert('agent_messages', {
        id: crypto.randomUUID(),
        conversation_id: conversation,
        member_id: who.id,
        run_id: run,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: textParts(`m${i}`),
      })
    await finalRun(who, await startRunOk(who, scriptText({ reply: 'ok' })))
    const { count } = await service
      .from('agent_messages')
      .select('*', { count: 'exact', head: true })
      .eq('conversation_id', conversation)
    expect(count).toBe(32)
  })
})

describe('read_journal (E10-REQ-25)', () => {
  it('returns an older entry in full, and finds none of another member, a deleted day or a day with no entry', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    await entry(who, 40)
    await entry(who, 41, { is_deleted: true, deleted_at: new Date().toISOString() })
    await entry(other, 42)
    expect(await read(who, daysAgo(40))).toEqual({
      ok: true,
      value: { day: daysAgo(40), title: 'Title 40', body: 'Body 40' },
    })
    for (const day of [daysAgo(41), daysAgo(42), daysAgo(43)])
      expect(await read(who, day)).toMatchObject({ ok: false, code: 'not_found' })
    expect(await read(other, daysAgo(40))).toMatchObject({ ok: false, code: 'not_found' })
  })

  it('refuses a day that is not a date', async () => {
    const who = await newCaller()
    for (const day of ['yesterday', '2026-02-31', '2026-12-01; drop table', ''])
      expect(await read(who, day)).toMatchObject({ ok: false, code: 'invalid_arguments' })
  })

  it('is a tool of Mây that a run can call', async () => {
    const who = await newCaller()
    await entry(who, 40)
    const marker = crypto.randomUUID()
    await finalRun(
      who,
      await startRunOk(
        who,
        scriptText({ tools: [{ name: 'read_journal', input: { day: daysAgo(40) } }], reply: marker }),
      ),
    )
    expect(
      inputOf(marker)!
        .messages.map((m) => m.content)
        .join('\n'),
    ).toContain('Body 40')
  })
})
