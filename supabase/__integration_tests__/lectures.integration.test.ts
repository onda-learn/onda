import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  deleters,
  draftLesson,
  errorCode,
  insert,
  inserters,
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

const table = 'lectures'
// `member` owns every course here; its audience is everyone, so a published one is open to all.
const newCourse = async (extra: Record<string, unknown> = {}) =>
  (await insert('courses', { title: 'C', audience: 'everyone', created_by: c.member.id, ...extra })).id as string
const tree = async (state: { published?: boolean; deleted?: boolean } = {}) => {
  const courseId = await newCourse({ status: state.published ? 'published' : 'draft' })
  const lectureId = (await insert(table, { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  const row = { lecture_id: lectureId, course_id: courseId, lesson_id: await draftLesson(), position: 1 }
  const placementId = (await insert('lecture_lessons', row)).id as string
  if (state.deleted) await update('courses', { id: courseId }, { is_deleted: true })
  return { courseId, lectureId, placementId }
}

describe('lectures: create', () => {
  it('lets only the owner or an admin add a lecture to a course', async () => {
    const make = async () => {
      const id = crypto.randomUUID()
      return { row: { id, course_id: await newCourse(), title: 'L', position: 1 }, key: { id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('admin', 'member'))
  })

  it('refuses adding a lecture to a deleted course', async () => {
    const make = async () => {
      const id = crypto.randomUUID()
      return { row: { id, course_id: (await tree({ deleted: true })).courseId, title: 'L', position: 2 }, key: { id } }
    }
    expect(await inserters(c, table, make)).toEqual(only())
  })
})

describe('lectures: read', () => {
  it('follows its course: draft for its owner and admins, published for active members, deleted for no one', async () => {
    expect(await readers(c, table, { id: (await tree()).lectureId })).toEqual(only('admin', 'member'))
    expect(await readers(c, table, { id: (await tree({ published: true })).lectureId })).toEqual(activeMembers)
    expect(await readers(c, table, { id: (await tree({ published: true, deleted: true })).lectureId })).toEqual(only())
  })
})

describe('lectures: update', () => {
  it('lets only the owner or an admin change a lecture at any time', async () => {
    expect(await updaters(c, table, async () => ({ id: (await tree()).lectureId }), { title: 'Changed' })).toEqual(
      only('admin', 'member'),
    )
    expect(
      await updaters(c, table, async () => ({ id: (await tree({ published: true })).lectureId }), { position: 3 }),
    ).toEqual(only('admin', 'member'))
  })
})

describe('lectures: delete', () => {
  it('lets only the owner or an admin hard-delete a lecture, with its placements', async () => {
    expect(await deleters(c, table, async () => ({ id: (await tree({ published: true })).lectureId }))).toEqual(
      only('admin', 'member'),
    )
    const t = await tree()
    await c.member.client.from(table).delete().eq('id', t.lectureId)
    expect(await stored('lecture_lessons', { id: t.placementId })).toBeNull()
  })
})

describe('lectures: constraints', () => {
  it('keeps positions unique within a course and at least 1, and title 1 to 120 characters', async () => {
    const t = await tree()
    const code = (row: Record<string, unknown>) =>
      errorCode(c.member.client.from(table).insert({ course_id: t.courseId, title: 'L', ...row }))
    expect(await code({ position: 1 })).toBe('23505')
    expect(await code({ position: 0 })).toBe('23514')
    expect(await code({ position: 2, title: '' })).toBe('23514')
    expect(await code({ position: 2, title: 'x'.repeat(121) })).toBe('23514')
    expect(await code({ position: 2, title: 'x'.repeat(120) })).toBeNull()
  })
})
