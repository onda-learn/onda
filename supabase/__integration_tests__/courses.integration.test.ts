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
  service,
  stored,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'courses'
// `member` owns the course; a course starts invited.
const newCourse = async (status = 'draft', extra: Record<string, unknown> = {}) =>
  (await insert(table, { title: 'Course', status, created_by: c.member.id, ...extra })).id as string

describe('courses: create', () => {
  it('lets every active member create a course', async () => {
    const make = async () => {
      const id = crypto.randomUUID()
      return { row: { id, title: 'C' }, key: { id } }
    }
    expect(await inserters(c, table, make)).toEqual(activeMembers)
  })

  it('records the creating member as owner of an invited draft', async () => {
    const id = crypto.randomUUID()
    expect(await canInsert(c.member, table, { id, title: 'C' }, { id })).toBe(true)
    expect(await stored(table, { id })).toMatchObject({
      created_by: c.member.id,
      status: 'draft',
      audience: 'invited',
      published_at: null,
    })
    expect((await c.member.client.from(table).insert({ title: 'C' }).select().single()).error).toBeNull()
  })
})

describe('courses: read', () => {
  it('shows a draft to its owner and admins, and an everyone course, published, to every active member', async () => {
    expect(await readers(c, table, { id: await newCourse() })).toEqual(only('admin', 'member'))
    expect(await readers(c, table, { id: await newCourse('published') })).toEqual(only('admin', 'member'))
    expect(await readers(c, table, { id: await newCourse('published', { audience: 'everyone' }) })).toEqual(
      activeMembers,
    )
  })

  it('returns a deleted course to no one', async () => {
    const id = await newCourse('published', { audience: 'everyone' })
    expect(await canUpdate(c.member, table, { id }, { is_deleted: true })).toBe(true)
    expect(await readers(c, table, { id })).toEqual(only())
  })
})

describe('courses: update', () => {
  it('lets only the owner change a course, draft or published', async () => {
    expect(await updaters(c, table, async () => ({ id: await newCourse() }), { title: 'Changed' })).toEqual(
      only('member'),
    )
    expect(
      await updaters(c, table, async () => ({ id: await newCourse('published') }), { description: 'Changed' }),
    ).toEqual(only('member'))
  })

  it('refuses every member writing the system columns', async () => {
    const id = await newCourse()
    for (const patch of [
      { status: 'published' },
      { audience: 'everyone' },
      { created_by: c.other.id },
      { public_requested_at: new Date().toISOString() },
      { disable_note: 'x' },
    ]) {
      for (const who of [c.member, c.admin])
        expect(await errorCode(who.client.from(table).update(patch).eq('id', id))).toBe('42501')
    }
    for (const row of [{ status: 'published' }, { audience: 'everyone' }, { created_by: c.other.id }])
      expect(await errorCode(c.member.client.from(table).insert({ title: 'C', ...row }))).toBe('42501')
  })

  it('lets only the owner or an admin soft-delete a course, and records who did', async () => {
    expect(await updaters(c, table, async () => ({ id: await newCourse() }), { is_deleted: true })).toEqual(
      only('admin', 'member'),
    )
    const id = await newCourse()
    await c.admin.client.from(table).update({ is_deleted: true }).eq('id', id)
    expect(await stored(table, { id })).toMatchObject({ is_deleted: true, deleted_by: c.admin.id })
    expect(await canRead(c.admin, table, { id })).toBe(false)
  })

  it('refuses an admin changing anything else along with the soft delete', async () => {
    const id = await newCourse()
    expect(await canUpdate(c.admin, table, { id }, { is_deleted: true, title: 'Changed' })).toBe(false)
    expect(await stored(table, { id })).toMatchObject({ is_deleted: false, title: 'Course' })
  })

  it('refuses restoring a deleted course', async () => {
    const id = await newCourse()
    await c.member.client.from(table).update({ is_deleted: true }).eq('id', id)
    for (const who of [c.member, c.admin])
      expect(await canUpdate(who, table, { id }, { is_deleted: false })).toBe(false)
  })
})

describe('courses: delete', () => {
  it('allows no hard delete', async () => {
    expect(await deleters(c, table, async () => ({ id: await newCourse() }))).toEqual(only())
  })
})

describe('courses: constraints', () => {
  const code = (row: Record<string, unknown>) => errorCode(c.member.client.from(table).insert(row))

  it('keeps title 1 to 120 characters and description at most 500', async () => {
    expect(await code({ title: '' })).toBe('23514')
    expect(await code({ title: 'x'.repeat(121) })).toBe('23514')
    expect(await code({})).toBe('23502')
    expect(await code({ title: 'C', description: 'x'.repeat(501) })).toBe('23514')
    expect(await code({ title: 'x'.repeat(120), description: 'x'.repeat(500) })).toBeNull()
  })

  it('accepts only the four statuses, with the disable trio exactly when disabled', async () => {
    const write = (row: Record<string, unknown>) => errorCode(service.from(table).insert({ title: 'C', ...row }))
    expect(await write({ status: 'hidden' })).toBe('23514')
    expect(await write({ status: 'disabled' })).toBe('23514')
    expect(await write({ disable_note: 'x' })).toBe('23514')
    const off = { status: 'disabled', disabled_at: new Date().toISOString(), disabled_by: c.admin.id }
    expect(await write({ ...off, disable_note: 'x'.repeat(501) })).toBe('23514')
    expect(await write({ ...off, disable_note: 'x' })).toBeNull()
  })

  it('never returns a course to draft, and names a member as owner', async () => {
    const id = await newCourse('published')
    expect((await service.from(table).update({ status: 'draft' }).eq('id', id)).error?.code).toBe('23514')
    expect(await errorCode(service.from(table).insert({ title: 'C', created_by: crypto.randomUUID() }))).toBe('23503')
  })

  // E05-REQ-04.1
  it('accepts islands, mountains or space as theme, defaults to space and refuses any other', async () => {
    expect(await code({ title: 'C', theme: 'jungle' })).toBe('23514')
    expect(await code({ title: 'C', theme: null })).toBe('23502')
    for (const theme of ['islands', 'mountains', 'space']) expect(await code({ title: 'C', theme })).toBeNull()
    expect((await insert(table, { title: 'C' })).theme).toBe('space')
  })

  it('lets the owner change the theme and refuses an unknown one', async () => {
    const id = await newCourse()
    expect(await canUpdate(c.member, table, { id }, { theme: 'islands' })).toBe(true)
    expect(await stored(table, { id })).toMatchObject({ theme: 'islands' })
    expect(await errorCode(c.member.client.from(table).update({ theme: 'jungle' }).eq('id', id))).toBe('23514')
    expect(await canUpdate(c.other, table, { id }, { theme: 'space' })).toBe(false)
  })

  it('offers a final quiz by default, and lets only the owner turn it off', async () => {
    expect((await insert(table, { title: 'C' })).has_final_quiz).toBe(true)
    const id = crypto.randomUUID()
    expect(await canInsert(c.member, table, { id, title: 'C', has_final_quiz: false }, { id })).toBe(true)
    expect(await stored(table, { id })).toMatchObject({ has_final_quiz: false })
    expect(await canUpdate(c.member, table, { id }, { has_final_quiz: true })).toBe(true)
    expect(await canUpdate(c.other, table, { id }, { has_final_quiz: false })).toBe(false)
  })

  it('refuses a caller setting published_at by hand', async () => {
    expect(await code({ title: 'C', published_at: new Date().toISOString() })).toBe('42501')
  })
})
