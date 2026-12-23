import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { callModel } from '@/server/agents/gateway'
import {
  listMayMemory,
  mayMemoryForProfile,
  removeAllMayMemory,
  removeMayMemory,
} from '@/features/companion/services/may-memory'
import { agentRun } from '@/server/jobs/registry'
import { startWorker } from '@/server/worker/worker'
import { finalRun, scriptText, startRunOk } from '@/tests/support/agents'
import { insert, newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

// What a learner reads and removes of Mây's memory (E10-REQ-30 to 33).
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

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
const memory = async (who: Caller, body: string, created: string) =>
  (await insert('companion_memories', { member_id: who.id, body, created_at: created })).id as string
const entry = async (who: Caller, back: number, extra: Record<string, unknown> = {}) =>
  (
    await insert('companion_journal_entries', {
      member_id: who.id,
      day: daysAgo(back),
      title: `Title ${back}`,
      body: `Body ${back}`,
      read_through_seq: 1,
      ...extra,
    })
  ).id as string
const inputOf = (marker: string) =>
  vi
    .mocked(callModel)
    .mock.calls.map(([r]) => r)
    .findLast((r) => r.messages.some((m) => m.content.includes(marker)))
const runText = async (who: Caller) => {
  const marker = crypto.randomUUID()
  await finalRun(who, await startRunOk(who, scriptText({ reply: marker })))
  return inputOf(marker)!
    .messages.map((m) => m.content)
    .join('\n')
}

describe('listMayMemory (E10-REQ-30)', () => {
  it('returns memories newest first and journal days newest first, with no removed row, no placeholder and no other member', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    const old = await memory(who, 'Older', '2026-01-01T00:00:00Z')
    const fresh = await memory(who, 'Newer', '2026-02-01T00:00:00Z')
    const gone = await memory(who, 'Gone', '2026-03-01T00:00:00Z')
    await service.from('companion_memories').update({ is_deleted: true }).eq('id', gone)
    await memory(other, 'Not mine', '2026-03-01T00:00:00Z')
    const d3 = await entry(who, 3)
    const d1 = await entry(who, 1)
    await entry(who, 2, { is_deleted: true, deleted_at: new Date().toISOString() })
    await entry(who, 5, { title: '-', body: '-', is_deleted: true, deleted_at: new Date().toISOString() })
    await entry(other, 1)

    const read = await listMayMemory(who.client, who.id)
    expect(read).toEqual({
      success: true,
      data: {
        memories: [
          { id: fresh, body: 'Newer' },
          { id: old, body: 'Older' },
        ],
        journal: [
          { id: d1, day: daysAgo(1), title: 'Title 1', body: 'Body 1' },
          { id: d3, day: daysAgo(3), title: 'Title 3', body: 'Body 3' },
        ],
      },
    })
  })
})

describe('removeMayMemory (E10-REQ-31)', () => {
  it('removes a memory with the soft-delete trio set by the member, and it leaves the list and the next run', async () => {
    const who = await newCaller()
    const id = await memory(who, 'Secret removed fact', new Date().toISOString())
    const kept = await memory(who, 'Kept fact', new Date().toISOString())
    expect(await removeMayMemory(who.client, who.id, { kind: 'memory', id })).toEqual({ success: true, data: null })
    const [row] = (await service.from('companion_memories').select('is_deleted, deleted_at, deleted_by').eq('id', id))
      .data!
    expect(row).toMatchObject({ is_deleted: true, deleted_by: who.id })
    expect(row!.deleted_at).not.toBeNull()
    const read = await listMayMemory(who.client, who.id)
    expect(read.success && read.data.memories.map((m) => m.id)).toEqual([kept])
    const text = await runText(who)
    expect(text).toContain('Kept fact')
    expect(text).not.toContain('Secret removed fact')
  })

  it('removes a journal entry and it leaves the list and the next run', async () => {
    const who = await newCaller()
    const id = await entry(who, 1, { title: 'Secret removed title', body: 'Secret removed body' })
    expect(await removeMayMemory(who.client, who.id, { kind: 'journal', id })).toEqual({ success: true, data: null })
    expect(
      await service.from('companion_journal_entries').select('is_deleted, deleted_by').eq('id', id).single(),
    ).toMatchObject({ data: { is_deleted: true, deleted_by: who.id } })
    const read = await listMayMemory(who.client, who.id)
    expect(read.success && read.data.journal).toEqual([])
    expect(await runText(who)).not.toContain('Secret removed')
  })

  it('refuses a row of another member, and a row already removed', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    const theirs = await memory(other, 'Theirs', new Date().toISOString())
    const theirDay = await entry(other, 1)
    expect(await removeMayMemory(who.client, who.id, { kind: 'memory', id: theirs })).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await removeMayMemory(who.client, who.id, { kind: 'journal', id: theirDay })).toEqual({
      success: false,
      error: 'not_found',
    })
    const read = await listMayMemory(other.client, other.id)
    expect(read.success && [read.data.memories.length, read.data.journal.length]).toEqual([1, 1])
    const mine = await memory(who, 'Mine', new Date().toISOString())
    await removeMayMemory(who.client, who.id, { kind: 'memory', id: mine })
    expect(await removeMayMemory(who.client, who.id, { kind: 'memory', id: mine })).toEqual({
      success: false,
      error: 'not_found',
    })
  })
})

describe('removeAllMayMemory (E10-REQ-32)', () => {
  it('removes every memory and entry of the member and no one else’s', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    await memory(who, 'One', new Date().toISOString())
    await memory(who, 'Two', new Date().toISOString())
    await entry(who, 1)
    await entry(who, 2)
    await memory(other, 'Theirs', new Date().toISOString())
    await entry(other, 1)
    expect(await removeAllMayMemory(who.client, who.id)).toEqual({ success: true, data: null })
    const mine = await listMayMemory(who.client, who.id)
    expect(mine).toEqual({ success: true, data: { memories: [], journal: [] } })
    const theirs = await listMayMemory(other.client, other.id)
    expect(theirs.success && [theirs.data.memories.length, theirs.data.journal.length]).toEqual([1, 1])
    expect(await removeAllMayMemory(who.client, who.id)).toEqual({ success: true, data: null })
  })
})

describe('mayMemoryForProfile (E10-REQ-33)', () => {
  it('is null with no model configured, and holds the lists with one', async () => {
    const who = await newCaller()
    await memory(who, 'Fact', new Date().toISOString())
    vi.stubEnv('ONDA_MODEL_DIALOGUE', '')
    expect(await mayMemoryForProfile(who.client, who.id)).toBeNull()
    vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted')
    expect(await mayMemoryForProfile(who.client, who.id)).toMatchObject({ memories: [{ body: 'Fact' }], journal: [] })
  })
})
