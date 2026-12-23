import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  courseTree,
  deleters,
  draftLesson,
  errorCode,
  insert,
  inserters,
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

const table = 'lectures'
const tree = async (state: { published?: boolean; deleted?: boolean } = {}) => courseTree(await draftLesson(), state)
const newCourse = async () => (await insert('courses', { title: 'C' })).id as string

describe('lectures: create', () => {
  it('lets only an active admin add a lecture to a course', async () => {
    const make = async () => {
      const id = crypto.randomUUID()
      return { row: { id, course_id: await newCourse(), title: 'L', position: 1 }, key: { id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('admin'))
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
  it('follows its course: draft for admins, published for active members, deleted for no one', async () => {
    expect(await readers(c, table, { id: (await tree()).lectureId })).toEqual(only('admin'))
    expect(await readers(c, table, { id: (await tree({ published: true })).lectureId })).toEqual(activeMembers)
    expect(await readers(c, table, { id: (await tree({ published: true, deleted: true })).lectureId })).toEqual(only())
  })
})

describe('lectures: update', () => {
  it('lets only an active admin change a lecture at any time', async () => {
    expect(await updaters(c, table, async () => ({ id: (await tree()).lectureId }), { title: 'Changed' })).toEqual(
      only('admin'),
    )
    expect(
      await updaters(c, table, async () => ({ id: (await tree({ published: true })).lectureId }), { position: 3 }),
    ).toEqual(only('admin'))
  })
})

describe('lectures: delete', () => {
  it('lets only an active admin hard-delete a lecture, with its placements', async () => {
    expect(await deleters(c, table, async () => ({ id: (await tree({ published: true })).lectureId }))).toEqual(
      only('admin'),
    )
    const t = await tree()
    await c.admin.client.from(table).delete().eq('id', t.lectureId)
    expect(await stored('lecture_lessons', { id: t.placementId })).toBeNull()
  })
})

describe('lectures: constraints', () => {
  it('keeps positions unique within a course and at least 1, and title 1 to 120 characters', async () => {
    const t = await tree()
    const code = (row: Record<string, unknown>) =>
      errorCode(c.admin.client.from(table).insert({ course_id: t.courseId, title: 'L', ...row }))
    expect(await code({ position: 1 })).toBe('23505')
    expect(await code({ position: 0 })).toBe('23514')
    expect(await code({ position: 2, title: '' })).toBe('23514')
    expect(await code({ position: 2, title: 'x'.repeat(121) })).toBe('23514')
    expect(await code({ position: 2, title: 'x'.repeat(120) })).toBeNull()
  })
})
