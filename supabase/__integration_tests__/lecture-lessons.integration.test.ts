import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  canInsert,
  canRead,
  deleters,
  errorCode,
  insert,
  inserters,
  lessonTree,
  only,
  readers,
  stored,
  update,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lecture_lessons'
const publishedLesson = async () => (await lessonTree({ publishedBy: c.admin.id })).lessonId

// `member` owns every course here; its audience is everyone, so a published one is open to all.
async function courseTree(lessonId: string, state: { published?: boolean; deleted?: boolean } = {}) {
  const course = { title: 'Course', audience: 'everyone', created_by: c.member.id }
  const courseId = (await insert('courses', { ...course, status: state.published ? 'published' : 'draft' }))
    .id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  const row = { lecture_id: lectureId, course_id: courseId, lesson_id: lessonId, position: 1 }
  const placementId = (await insert(table, row)).id as string
  if (state.deleted) await update('courses', { id: courseId }, { is_deleted: true })
  return { courseId, lectureId, placementId }
}

describe('lecture_lessons: create', () => {
  const place = async (lessonId: string) => {
    const t = await courseTree(await publishedLesson())
    const id = crypto.randomUUID()
    return {
      row: { id, lecture_id: t.lectureId, course_id: t.courseId, lesson_id: lessonId, position: 2 },
      key: { id },
    }
  }

  it('lets only the owner or an admin place a lesson in a lecture', async () => {
    expect(await inserters(c, table, async () => place(await publishedLesson()))).toEqual(only('admin', 'member'))
  })

  it("takes a published lesson or the owner's shared one, and no other", async () => {
    const can = async (lessonId: string) => {
      const { row, key } = await place(lessonId)
      return canInsert(c.member, table, row, key)
    }
    expect(await can(await publishedLesson())).toBe(true)
    expect(await can((await lessonTree({ authorId: c.member.id, shared: true })).lessonId)).toBe(true)
    expect(await can((await lessonTree({ authorId: c.other.id, shared: true })).lessonId)).toBe(false)
    expect(await can((await lessonTree({ authorId: c.member.id })).lessonId)).toBe(false)
    expect(await can((await lessonTree({ publishedBy: c.admin.id, deleted: true })).lessonId)).toBe(false)
  })
})

describe('lecture_lessons: read', () => {
  it('follows its course for a published lesson', async () => {
    expect(await readers(c, table, { id: (await courseTree(await publishedLesson())).placementId })).toEqual(
      only('admin', 'member'),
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

  it('another member reads a published course with its lectures and placements', async () => {
    const lessonId = await publishedLesson()
    const t = await courseTree(lessonId, { published: true })
    expect(await canRead(c.other, 'courses', { id: t.courseId })).toBe(true)
    expect(await canRead(c.other, 'lectures', { id: t.lectureId })).toBe(true)
    expect(await canRead(c.other, table, { id: t.placementId })).toBe(true)
    expect(await canRead(c.other, 'lessons', { id: lessonId })).toBe(true)
  })

  it('a placement of a draft or deleted lesson exposes neither the lesson nor the placement to another member', async () => {
    const draftId = (await lessonTree()).lessonId
    const draft = await courseTree(draftId, { published: true })
    expect(await readers(c, table, { id: draft.placementId })).toEqual(only('admin', 'member'))
    expect(await canRead(c.other, 'lessons', { id: draftId })).toBe(false)
    const deleted = await courseTree((await lessonTree({ publishedBy: c.admin.id, deleted: true })).lessonId, {
      published: true,
    })
    expect(await readers(c, table, { id: deleted.placementId })).toEqual(only('admin', 'member'))
  })
})

describe('lecture_lessons: update', () => {
  it('lets only the owner or an admin reorder a placement at any time', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({ id: (await courseTree(await publishedLesson(), { published: true })).placementId }),
        { position: 4 },
      ),
    ).toEqual(only('admin', 'member'))
  })

  it('lets the owner move a placement to another lecture of the same course only', async () => {
    const t = await courseTree(await publishedLesson())
    const lecture2 = (await insert('lectures', { course_id: t.courseId, title: 'L2', position: 2 })).id as string
    expect(
      await errorCode(c.member.client.from(table).update({ lecture_id: lecture2 }).eq('id', t.placementId)),
    ).toBeNull()
    expect(await stored(table, { id: t.placementId })).toMatchObject({ lecture_id: lecture2 })
    const other = await courseTree(await publishedLesson())
    expect(
      await errorCode(c.member.client.from(table).update({ lecture_id: other.lectureId }).eq('id', t.placementId)),
    ).toBe('23503')
  })
})

describe('lecture_lessons: delete', () => {
  it('lets only the owner or an admin hard-delete a placement, and the lesson stays', async () => {
    expect(
      await deleters(c, table, async () => ({
        id: (await courseTree(await publishedLesson(), { published: true })).placementId,
      })),
    ).toEqual(only('admin', 'member'))
    const lessonId = await publishedLesson()
    const t = await courseTree(lessonId)
    await c.member.client.from(table).delete().eq('id', t.placementId)
    expect(await stored('lessons', { id: lessonId })).not.toBeNull()
  })
})

describe('lecture_lessons: constraints', () => {
  it('keeps positions unique within a lecture and at least 1, and a lesson once per course', async () => {
    const lessonId = await publishedLesson()
    const t = await courseTree(lessonId)
    const code = async (row: Record<string, unknown>) =>
      errorCode(
        c.member.client
          .from(table)
          .insert({ lecture_id: t.lectureId, course_id: t.courseId, lesson_id: await publishedLesson(), ...row }),
      )
    expect(await code({ position: 1 })).toBe('23505')
    expect(await code({ position: 0 })).toBe('23514')
    expect(await code({ position: 2, lesson_id: lessonId })).toBe('23505')
  })

  it('requires (lecture_id, course_id) to name one lecture', async () => {
    const t = await courseTree(await publishedLesson())
    const other = await courseTree(await publishedLesson())
    const res = await c.member.client
      .from(table)
      .insert({ lecture_id: t.lectureId, course_id: other.courseId, lesson_id: await publishedLesson(), position: 5 })
    expect(res.error?.code).toBe('23503')
  })
})
