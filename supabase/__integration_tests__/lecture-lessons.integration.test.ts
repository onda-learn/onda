import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  canRead,
  courseTree,
  deleters,
  draftLesson,
  errorCode,
  insert,
  inserters,
  lessonTree,
  only,
  readers,
  stored,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lecture_lessons'
const publishedLesson = async () => (await lessonTree({ publishedBy: c.admin.id })).lessonId

describe('lecture_lessons: create', () => {
  it('lets only an active admin place a lesson in a lecture', async () => {
    const make = async () => {
      const t = await courseTree(await publishedLesson())
      const id = crypto.randomUUID()
      return {
        row: { id, lecture_id: t.lectureId, course_id: t.courseId, lesson_id: await draftLesson(), position: 2 },
        key: { id },
      }
    }
    expect(await inserters(c, table, make)).toEqual(only('admin'))
  })
})

describe('lecture_lessons: read', () => {
  it('follows its course for a published lesson', async () => {
    expect(await readers(c, table, { id: (await courseTree(await publishedLesson())).placementId })).toEqual(
      only('admin'),
    )
    expect(
      await readers(c, table, { id: (await courseTree(await publishedLesson(), { published: true })).placementId }),
    ).toEqual(activeMembers)
    expect(
      await readers(c, table, {
        id: (await courseTree(await publishedLesson(), { published: true, deleted: true })).placementId,
      }),
    ).toEqual(only())
  })

  it('a member reads a published course with its lectures and placements', async () => {
    const lessonId = await publishedLesson()
    const t = await courseTree(lessonId, { published: true })
    expect(await canRead(c.member, 'courses', { id: t.courseId })).toBe(true)
    expect(await canRead(c.member, 'lectures', { id: t.lectureId })).toBe(true)
    expect(await canRead(c.member, table, { id: t.placementId })).toBe(true)
    expect(await canRead(c.member, 'lessons', { id: lessonId })).toBe(true)
  })

  it('a placement of a draft or deleted lesson exposes neither the lesson nor the placement to a member', async () => {
    const draftId = (await lessonTree()).lessonId
    const draft = await courseTree(draftId, { published: true })
    expect(await readers(c, table, { id: draft.placementId })).toEqual(only('admin'))
    expect(await canRead(c.member, 'lessons', { id: draftId })).toBe(false)
    const deleted = await courseTree((await lessonTree({ publishedBy: c.admin.id, deleted: true })).lessonId, {
      published: true,
    })
    expect(await readers(c, table, { id: deleted.placementId })).toEqual(only('admin'))
  })
})

describe('lecture_lessons: update', () => {
  it('lets only an active admin reorder a placement at any time', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({ id: (await courseTree(await publishedLesson(), { published: true })).placementId }),
        { position: 4 },
      ),
    ).toEqual(only('admin'))
  })

  it('lets an admin move a placement to another lecture of the same course only', async () => {
    const t = await courseTree(await publishedLesson())
    const lecture2 = (await insert('lectures', { course_id: t.courseId, title: 'L2', position: 2 })).id as string
    expect(
      await errorCode(c.admin.client.from(table).update({ lecture_id: lecture2 }).eq('id', t.placementId)),
    ).toBeNull()
    expect(await stored(table, { id: t.placementId })).toMatchObject({ lecture_id: lecture2 })
    const other = await courseTree(await publishedLesson())
    expect(
      await errorCode(c.admin.client.from(table).update({ lecture_id: other.lectureId }).eq('id', t.placementId)),
    ).toBe('23503')
  })
})

describe('lecture_lessons: delete', () => {
  it('lets only an active admin hard-delete a placement, and the lesson stays', async () => {
    expect(
      await deleters(c, table, async () => ({
        id: (await courseTree(await publishedLesson(), { published: true })).placementId,
      })),
    ).toEqual(only('admin'))
    const lessonId = await publishedLesson()
    const t = await courseTree(lessonId)
    await c.admin.client.from(table).delete().eq('id', t.placementId)
    expect(await stored('lessons', { id: lessonId })).not.toBeNull()
  })
})

describe('lecture_lessons: constraints', () => {
  it('keeps positions unique within a lecture and at least 1, and a lesson once per course', async () => {
    const lessonId = await publishedLesson()
    const t = await courseTree(lessonId)
    const code = async (row: Record<string, unknown>) =>
      errorCode(
        c.admin.client
          .from(table)
          .insert({ lecture_id: t.lectureId, course_id: t.courseId, lesson_id: await draftLesson(), ...row }),
      )
    expect(await code({ position: 1 })).toBe('23505')
    expect(await code({ position: 0 })).toBe('23514')
    expect(await code({ position: 2, lesson_id: lessonId })).toBe('23505')
  })

  it('requires (lecture_id, course_id) to name one lecture', async () => {
    const t = await courseTree(await publishedLesson())
    const other = await courseTree(await publishedLesson())
    const res = await c.admin.client
      .from(table)
      .insert({ lecture_id: t.lectureId, course_id: other.courseId, lesson_id: await draftLesson(), position: 5 })
    expect(res.error?.code).toBe('23503')
  })
})
