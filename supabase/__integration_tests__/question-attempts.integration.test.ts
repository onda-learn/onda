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
  update,
  updaters,
  type Callers,
  type Tree,
} from '@/tests/support/onda-db'

let c: Callers
let published: Tree
beforeAll(async () => {
  c = await callers()
  published = await lessonTree({ publishedBy: c.admin.id })
})

const table = 'question_attempts'
const attemptRow = (memberId: string, t: Tree = published) => ({
  id: crypto.randomUUID(),
  member_id: memberId,
  question_id: t.questionId,
  lesson_id: t.lessonId,
  response: { choice_id: crypto.randomUUID() },
  is_correct: false,
})
const attemptOf = async (memberId: string) => ({ id: (await insert(table, attemptRow(memberId))).id as string })
const serviceCode = async (row: Record<string, unknown>) => (await service.from(table).insert(row)).error?.code ?? null

describe('question_attempts: create', () => {
  it('gives no caller an insert right, not even for their own attempt; the server stores it', async () => {
    expect(
      await inserters(c, table, async () => {
        const row = attemptRow(c.member.id)
        return { row, key: { id: row.id } }
      }),
    ).toEqual(only())
    const own = attemptRow(c.member.id)
    await c.member.client.from(table).insert(own)
    expect(await canRead(c.member, table, { id: own.id })).toBe(false)
    expect(await serviceCode(attemptRow(c.member.id))).toBeNull()
  })
})

describe('question_attempts: read', () => {
  it('lets only the member read their own attempts; admins and other members read none', async () => {
    expect(await readers(c, table, await attemptOf(c.member.id))).toEqual(only('member'))
    expect(await readers(c, table, await attemptOf(c.admin.id))).toEqual(only('admin'))
  })

  it('hides a suspended or removed member’s own attempts from them', async () => {
    expect(await canRead(c.suspended, table, await attemptOf(c.suspended.id))).toBe(false)
    expect(await canRead(c.removed, table, await attemptOf(c.removed.id))).toBe(false)
  })

  it('keeps the attempts of a deleted lesson readable by their member', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    const id = (await insert(table, attemptRow(c.member.id, t))).id as string
    await update('lessons', { id: t.lessonId }, { is_deleted: true })
    expect(await canRead(c.member, table, { id })).toBe(true)
  })
})

describe('question_attempts: update and delete', () => {
  it('gives no caller an update right', async () => {
    expect(await updaters(c, table, () => attemptOf(c.member.id), { is_correct: true })).toEqual(only())
  })

  it('gives no caller a delete right', async () => {
    expect(await deleters(c, table, () => attemptOf(c.member.id))).toEqual(only())
  })

  it('gives the server no update or delete right either', async () => {
    const { id } = await attemptOf(c.member.id)
    expect((await service.from(table).update({ is_correct: true }).eq('id', id)).error?.code).toBe('42501')
    expect((await service.from(table).delete().eq('id', id)).error?.code).toBe('42501')
  })
})

describe('question_attempts: constraints', () => {
  it('requires (question_id, lesson_id) to name one question', async () => {
    const other = await lessonTree({ publishedBy: c.admin.id })
    expect(await serviceCode({ ...attemptRow(c.member.id), lesson_id: other.lessonId })).toBe('23503')
  })

  it('keeps response a JSON object of at most 4 KiB', async () => {
    expect(await serviceCode({ ...attemptRow(c.member.id), response: [] })).toBe('23514')
    expect(await serviceCode({ ...attemptRow(c.member.id), response: { pad: 'x'.repeat(4 * 1024) } })).toBe('23514')
  })

  it('stores an attempt only for a published lesson', async () => {
    expect(await serviceCode(attemptRow(c.member.id, await lessonTree()))).toBe('23514')
  })

  it('stores an attempt once per id', async () => {
    const row = attemptRow(c.member.id)
    expect(await serviceCode(row)).toBeNull()
    expect(await serviceCode(row)).toBe('23505')
  })
})
