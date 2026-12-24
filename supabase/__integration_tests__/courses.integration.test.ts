import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  canInsert,
  canRead,
  canUpdate,
  deleters,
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

const table = 'courses'
const newCourse = async (status = 'draft') => (await insert(table, { title: 'Course', status })).id as string

describe('courses: create', () => {
  it('lets only an active admin create a course', async () => {
    const make = async () => {
      const id = crypto.randomUUID()
      return { row: { id, title: 'C' }, key: { id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('admin'))
  })

  it('records the creating admin', async () => {
    const id = crypto.randomUUID()
    expect(await canInsert(c.admin, table, { id, title: 'C' }, { id })).toBe(true)
    expect(await stored(table, { id })).toMatchObject({ created_by: c.admin.id, status: 'draft', published_at: null })
  })
})

describe('courses: read', () => {
  it('shows a draft to admins only and a published course to every active member', async () => {
    expect(await readers(c, table, { id: await newCourse() })).toEqual(only('admin'))
    expect(await readers(c, table, { id: await newCourse('published') })).toEqual(activeMembers)
  })

  it('returns a deleted course to no one', async () => {
    const id = await newCourse('published')
    expect(await canUpdate(c.admin, table, { id }, { is_deleted: true })).toBe(true)
    expect(await readers(c, table, { id })).toEqual(only())
  })
})

describe('courses: update', () => {
  it('lets only an active admin change a course, draft or published', async () => {
    expect(await updaters(c, table, async () => ({ id: await newCourse() }), { title: 'Changed' })).toEqual(
      only('admin'),
    )
    expect(
      await updaters(c, table, async () => ({ id: await newCourse('published') }), { description: 'Changed' }),
    ).toEqual(only('admin'))
  })

  it('sets published_at when the status becomes published, and clears it on unpublished', async () => {
    const id = await newCourse()
    expect(await canUpdate(c.admin, table, { id }, { status: 'published' })).toBe(true)
    expect((await stored(table, { id }))?.published_at).not.toBeNull()
    expect(await canUpdate(c.admin, table, { id }, { status: 'unpublished' })).toBe(true)
    expect((await stored(table, { id }))?.published_at).toBeNull()
  })

  it('lets only an active admin soft-delete a course, and records who did', async () => {
    expect(await updaters(c, table, async () => ({ id: await newCourse() }), { is_deleted: true })).toEqual(
      only('admin'),
    )
    const id = await newCourse()
    await c.admin.client.from(table).update({ is_deleted: true }).eq('id', id)
    expect(await stored(table, { id })).toMatchObject({ is_deleted: true, deleted_by: c.admin.id })
    expect(await canRead(c.admin, table, { id })).toBe(false)
  })

  it('refuses an admin restoring a deleted course', async () => {
    const id = await newCourse()
    await c.admin.client.from(table).update({ is_deleted: true }).eq('id', id)
    expect(await canUpdate(c.admin, table, { id }, { is_deleted: false })).toBe(false)
  })
})

describe('courses: delete', () => {
  it('allows no hard delete', async () => {
    expect(await deleters(c, table, async () => ({ id: await newCourse() }))).toEqual(only())
  })
})

describe('courses: constraints', () => {
  const code = (row: Record<string, unknown>) => errorCode(c.admin.client.from(table).insert(row))

  it('keeps title 1 to 120 characters and description at most 500', async () => {
    expect(await code({ title: '' })).toBe('23514')
    expect(await code({ title: 'x'.repeat(121) })).toBe('23514')
    expect(await code({})).toBe('23502')
    expect(await code({ title: 'C', description: 'x'.repeat(501) })).toBe('23514')
    expect(await code({ title: 'x'.repeat(120), description: 'x'.repeat(500) })).toBeNull()
  })

  it('accepts only draft, published or unpublished as status', async () => {
    expect(await code({ title: 'C', status: 'hidden' })).toBe('23514')
  })

  // E05-REQ-04.1
  it('accepts islands, mountains or space as theme, defaults to space and refuses any other', async () => {
    expect(await code({ title: 'C', theme: 'jungle' })).toBe('23514')
    expect(await code({ title: 'C', theme: null })).toBe('23502')
    for (const theme of ['islands', 'mountains', 'space']) expect(await code({ title: 'C', theme })).toBeNull()
    expect((await insert(table, { title: 'C' })).theme).toBe('space')
  })

  it('lets an admin change the theme and refuses an unknown one', async () => {
    const id = await newCourse()
    expect(await canUpdate(c.admin, table, { id }, { theme: 'islands' })).toBe(true)
    expect(await stored(table, { id })).toMatchObject({ theme: 'islands' })
    expect(await errorCode(c.admin.client.from(table).update({ theme: 'jungle' }).eq('id', id))).toBe('23514')
    expect(await canUpdate(c.member, table, { id }, { theme: 'space' })).toBe(false)
  })

  it('offers a final quiz by default, and lets only an admin turn it off', async () => {
    expect((await insert(table, { title: 'C' })).has_final_quiz).toBe(true)
    const id = crypto.randomUUID()
    expect(await canInsert(c.admin, table, { id, title: 'C', has_final_quiz: false }, { id })).toBe(true)
    expect(await stored(table, { id })).toMatchObject({ has_final_quiz: false })
    expect(await canUpdate(c.admin, table, { id }, { has_final_quiz: true })).toBe(true)
    expect(await canUpdate(c.member, table, { id }, { has_final_quiz: false })).toBe(false)
  })

  it('refuses a caller setting published_at by hand', async () => {
    expect(await code({ title: 'C', published_at: new Date().toISOString() })).toBe('42501')
  })
})
