import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canRead,
  deleters,
  insert,
  inserters,
  lessonTree,
  only,
  readers,
  service,
  updaters,
  type Callers,
  type Tree,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'activity_progress'
const progressRow = (memberId: string, t: Tree) => ({
  id: crypto.randomUUID(),
  member_id: memberId,
  activity_id: t.videoId,
  lesson_id: t.lessonId,
})
const published = () => lessonTree({ publishedBy: c.admin.id })
const progressOf = async (memberId: string) => ({
  id: (await insert(table, progressRow(memberId, await published()))).id as string,
})
const serviceCode = async (row: Record<string, unknown>) => (await service.from(table).insert(row)).error?.code ?? null

describe('activity_progress: create', () => {
  it('gives no caller an insert right, not even for their own progress; the server stores it', async () => {
    const t = await published()
    expect(
      await inserters(c, table, async () => {
        const row = progressRow(c.member.id, await published())
        return { row, key: { id: row.id } }
      }),
    ).toEqual(only())
    const own = progressRow(c.member.id, t)
    await c.member.client.from(table).insert(own)
    expect(await canRead(c.member, table, { id: own.id })).toBe(false)
    expect(await serviceCode(own)).toBeNull()
  })
})

describe('activity_progress: read', () => {
  it('lets only the member read their own progress; admins and other members read none', async () => {
    expect(await readers(c, table, await progressOf(c.member.id))).toEqual(only('member'))
    expect(await readers(c, table, await progressOf(c.admin.id))).toEqual(only('admin'))
  })

  it('hides a suspended or removed member’s own progress from them', async () => {
    expect(await canRead(c.suspended, table, await progressOf(c.suspended.id))).toBe(false)
    expect(await canRead(c.removed, table, await progressOf(c.removed.id))).toBe(false)
  })
})

describe('activity_progress: update and delete', () => {
  it('gives no caller an update right', async () => {
    expect(
      await updaters(c, table, () => progressOf(c.member.id), { created_at: '2020-01-01T00:00:00+00:00' }),
    ).toEqual(only())
  })

  it('gives no caller a delete right', async () => {
    expect(await deleters(c, table, () => progressOf(c.member.id))).toEqual(only())
  })

  it('gives the server no update or delete right either', async () => {
    const { id } = await progressOf(c.member.id)
    expect((await service.from(table).update({ created_at: new Date().toISOString() }).eq('id', id)).error?.code).toBe(
      '42501',
    )
    expect((await service.from(table).delete().eq('id', id)).error?.code).toBe('42501')
  })
})

describe('activity_progress: constraints', () => {
  it('stores one row per member and activity', async () => {
    const t = await published()
    expect(await serviceCode(progressRow(c.member.id, t))).toBeNull()
    expect(await serviceCode(progressRow(c.member.id, t))).toBe('23505')
  })

  it('requires (activity_id, lesson_id) to name one activity', async () => {
    const t = await published()
    const other = await published()
    expect(await serviceCode({ ...progressRow(c.member.id, t), lesson_id: other.lessonId })).toBe('23503')
  })

  it('stores progress only for a published lesson', async () => {
    expect(await serviceCode(progressRow(c.member.id, await lessonTree()))).toBe('23514')
  })
})
