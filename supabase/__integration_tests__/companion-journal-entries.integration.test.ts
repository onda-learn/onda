import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  deleters,
  newCaller,
  only,
  readers,
  service,
  stored,
  update,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

// E10-REQ-20: the six callers, and the one way the table differs from companion_memories.
let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'companion_journal_entries'
// A fresh day each time, since a member holds one entry for a day.
let n = 0
const freshDay = () => new Date(Date.UTC(2000, 0, 1 + n++)).toISOString().slice(0, 10)
const entry = (memberId: string, day = freshDay()) => ({
  id: crypto.randomUUID(),
  member_id: memberId,
  day,
  title: 'Giving feedback',
  body: 'Asked how to open a hard talk.',
  read_through_seq: 1,
})
const serviceCode = async (q: PromiseLike<{ error: { code?: string } | null }>) => (await q).error?.code ?? null
const made = async (memberId: string, day?: string) => ({
  id: (await service.from(table).insert(entry(memberId, day)).select().single()).data!.id as string,
})

describe('companion_journal_entries: create', () => {
  it('lets an active member write an entry for themselves only', async () => {
    const mine = Object.fromEntries(
      await Promise.all(
        (['admin', 'member', 'other', 'suspended', 'removed', 'anon'] as const).map(async (w) => {
          const row = entry(c[w].id || crypto.randomUUID())
          await c[w].client.from(table).insert(row)
          return [w, (await stored(table, { id: row.id })) !== null] as const
        }),
      ),
    )
    expect(mine).toEqual(only('admin', 'member', 'other'))
    expect((await c.member.client.from(table).insert(entry(c.other.id))).error?.code).toBe('42501')
  })
})

describe('companion_journal_entries: read', () => {
  it('shows an entry to its member only, never to an admin or another member', async () => {
    const { id } = await made(c.member.id)
    expect(await readers(c, table, { id })).toEqual(only('member'))
    expect(await readers(c, table, { id: (await made(c.admin.id)).id })).toEqual(only('admin'))
  })

  it('returns a deleted entry to its member, so the tidy-up finds where it stopped', async () => {
    const { id } = await made(c.member.id)
    await update(table, { id }, { is_deleted: true })
    expect(await readers(c, table, { id })).toEqual(only('member'))
  })
})

describe('companion_journal_entries: update', () => {
  it('lets only the member change the text and the cursor of their entry', async () => {
    expect(
      await updaters(c, table, async () => ({ id: (await made(c.member.id)).id }), {
        title: 'Changed.',
        read_through_seq: 9,
      }),
    ).toEqual(only('member'))
  })

  it('lets the member change a deleted entry, so its cursor can move', async () => {
    const { id } = await made(c.member.id)
    await update(table, { id }, { is_deleted: true })
    await c.member.client.from(table).update({ read_through_seq: 7 }).eq('id', id)
    expect(await stored(table, { id })).toMatchObject({ read_through_seq: 7, is_deleted: true })
  })

  it('keeps the owner, the day and the audit columns out of reach', async () => {
    const { id } = await made(c.member.id)
    for (const patch of [
      { member_id: c.other.id },
      { day: '2026-01-01' },
      { created_at: '2020-01-01T00:00:00Z' },
      { id: crypto.randomUUID() },
    ]) {
      expect((await c.member.client.from(table).update(patch).eq('id', id)).error?.code).toBe('42501')
    }
  })

  it('lets the member soft-delete their entry, with RETURNING', async () => {
    const { id } = await made(c.member.id)
    const { error } = await c.member.client
      .from(table)
      .update({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: c.member.id })
      .eq('id', id)
      .select()
    expect(error).toBeNull()
    expect(await stored(table, { id })).toMatchObject({ is_deleted: true })
  })
})

describe('companion_journal_entries: delete', () => {
  it('gives no caller a hard delete', async () => {
    expect(await deleters(c, table, async () => ({ id: (await made(c.member.id)).id }))).toEqual(only())
    expect(
      await serviceCode(
        service
          .from(table)
          .delete()
          .eq('id', (await made(c.member.id)).id),
      ),
    ).toBe('42501')
  })
})

describe('companion_journal_entries: constraints', () => {
  it('keeps the title 1 to 80 and the body 1 to 600 characters', async () => {
    const owner = await newCaller()
    const code = (patch: object, day: string) =>
      serviceCode(service.from(table).insert({ ...entry(owner.id, day), ...patch }))
    expect(await code({ title: '' }, '2026-01-01')).toBe('23514')
    expect(await code({ title: 'x'.repeat(81) }, '2026-01-02')).toBe('23514')
    expect(await code({ title: 'x'.repeat(80) }, '2026-01-03')).toBeNull()
    expect(await code({ body: '' }, '2026-01-04')).toBe('23514')
    expect(await code({ body: 'x'.repeat(601) }, '2026-01-05')).toBe('23514')
    expect(await code({ body: 'x'.repeat(600) }, '2026-01-06')).toBeNull()
  })

  it('holds one entry for each member and day, deleted or not', async () => {
    const owner = await newCaller()
    const { id } = await made(owner.id, '2026-02-01')
    await update(table, { id }, { is_deleted: true })
    expect(await serviceCode(service.from(table).insert(entry(owner.id, '2026-02-01')))).toBe('23505')
    expect(await serviceCode(service.from(table).insert(entry(owner.id, '2026-02-02')))).toBeNull()
  })

  it('needs an existing member and a cursor', async () => {
    expect(await serviceCode(service.from(table).insert(entry(crypto.randomUUID())))).toBe('23503')
    expect(
      await serviceCode(service.from(table).insert({ ...entry(c.member.id, '2026-03-01'), read_through_seq: null })),
    ).toBe('23502')
  })
})
