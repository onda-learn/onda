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

// E10-REQ-10 and the database parts of E10-REQ-15.
let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'companion_memories'
const body = 'Likes short lessons on the bus.'
const memory = (memberId: string, text = body) => ({ id: crypto.randomUUID(), member_id: memberId, body: text })
const serviceCode = async (q: PromiseLike<{ error: { code?: string } | null }>) => (await q).error?.code ?? null
const made = async (memberId: string) => ({
  id: (await service.from(table).insert(memory(memberId)).select().single()).data!.id as string,
})

describe('companion_memories: create', () => {
  it('lets an active member write a memory for themselves only', async () => {
    const mine = Object.fromEntries(
      await Promise.all(
        (['admin', 'member', 'other', 'suspended', 'removed', 'anon'] as const).map(async (w) => {
          const row = memory(c[w].id || crypto.randomUUID())
          await c[w].client.from(table).insert(row)
          return [w, (await stored(table, { id: row.id })) !== null] as const
        }),
      ),
    )
    expect(mine).toEqual(only('admin', 'member', 'other'))
    expect((await c.member.client.from(table).insert(memory(c.other.id))).error?.code).toBe('42501')
  })
})

describe('companion_memories: read', () => {
  it('shows a memory to its member only, never to an admin or another member', async () => {
    const { id } = await made(c.member.id)
    expect(await readers(c, table, { id })).toEqual(only('member'))
    expect(await readers(c, table, { id: (await made(c.admin.id)).id })).toEqual(only('admin'))
  })

  it('returns a deleted memory to no one', async () => {
    const { id } = await made(c.member.id)
    await update(table, { id }, { is_deleted: true })
    expect(await readers(c, table, { id })).toEqual(only())
  })
})

describe('companion_memories: update', () => {
  it('lets only the member change the body of their memory', async () => {
    expect(await updaters(c, table, async () => ({ id: (await made(c.member.id)).id }), { body: 'Changed.' })).toEqual(
      only('member'),
    )
  })

  it('keeps the owner and the audit columns out of reach', async () => {
    const { id } = await made(c.member.id)
    for (const patch of [
      { member_id: c.other.id },
      { created_at: '2020-01-01T00:00:00Z' },
      { id: crypto.randomUUID() },
    ]) {
      expect((await c.member.client.from(table).update(patch).eq('id', id)).error?.code).toBe('42501')
    }
  })

  it('lets the member soft-delete their memory, with RETURNING, and then no longer reads it', async () => {
    const { id } = await made(c.member.id)
    const { error } = await c.member.client.from(table).update({ is_deleted: true }).eq('id', id).select()
    expect(error).toBeNull()
    expect(await stored(table, { id })).toMatchObject({ is_deleted: true })
    expect((await stored(table, { id }))?.deleted_at).not.toBeNull()
    expect(await readers(c, table, { id })).toEqual(only())
  })

  it('stamps updated_at on a change', async () => {
    const { id } = await made(c.member.id)
    const before = (await stored(table, { id }))?.updated_at as string
    await new Promise((r) => setTimeout(r, 20))
    await c.member.client.from(table).update({ body: 'Later.' }).eq('id', id)
    expect(((await stored(table, { id }))?.updated_at as string) > before).toBe(true)
  })
})

describe('companion_memories: delete', () => {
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

describe('companion_memories: constraints', () => {
  it('keeps the body 1 to 300 characters', async () => {
    const insertCode = (text: string) => serviceCode(service.from(table).insert(memory(c.member.id, text)))
    expect(await insertCode('')).toBe('23514')
    expect(await insertCode('x'.repeat(301))).toBe('23514')
    expect(await insertCode('x'.repeat(300))).toBeNull()
    expect(await insertCode('x')).toBeNull()
  })

  it('refuses the 41st live memory, and a deleted one does not count', async () => {
    const owner = await newCaller()
    const rows = Array.from({ length: 40 }, () => memory(owner.id))
    expect(await serviceCode(service.from(table).insert(rows))).toBeNull()
    expect(await serviceCode(service.from(table).insert(memory(owner.id)))).toBe('23514')
    expect((await owner.client.from(table).insert(memory(owner.id))).error?.code).toBe('23514')
    await update(table, { id: rows[0]!.id }, { is_deleted: true })
    expect(await serviceCode(service.from(table).insert(memory(owner.id)))).toBeNull()
    expect(await serviceCode(service.from(table).update({ is_deleted: false }).eq('id', rows[0]!.id))).toBe('23514')
  })

  it('holds at 40 under concurrent inserts', async () => {
    const owner = await newCaller()
    await service.from(table).insert(Array.from({ length: 35 }, () => memory(owner.id)))
    const codes = await Promise.all(
      Array.from({ length: 12 }, () => serviceCode(service.from(table).insert(memory(owner.id)))),
    )
    expect(codes.filter((x) => x === null)).toHaveLength(5)
    const { count } = await service
      .from(table)
      .select('*', { count: 'exact', head: true })
      .eq('member_id', owner.id)
      .eq('is_deleted', false)
    expect(count).toBe(40)
  })

  it('needs an existing member', async () => {
    expect(await serviceCode(service.from(table).insert(memory(crypto.randomUUID())))).toBe('23503')
  })
})
