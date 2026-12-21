import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  canInsert,
  canRead,
  canUpdate,
  deleters,
  draftLesson,
  errorCode,
  inserters,
  lessonTree,
  only,
  publish,
  readers,
  service,
  stored,
  update,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const newRow = async () => {
  const id = crypto.randomUUID()
  return { row: { id, title: 'New', goal: 'Goal', content_language: 'vi' }, key: { id } }
}

describe('lessons: create', () => {
  it('lets only an active admin create a draft', async () => {
    expect(await inserters(c, 'lessons', newRow)).toEqual(only('admin'))
  })

  it('records the creating admin and starts at draft, version 1', async () => {
    const { row, key } = await newRow()
    expect(await canInsert(c.admin, 'lessons', row, key)).toBe(true)
    expect(await stored('lessons', key)).toMatchObject({ status: 'draft', version: 1, created_by: c.admin.id, is_deleted: false })
  })

  it('refuses an admin creating a lesson that is already published or deleted', async () => {
    const id = crypto.randomUUID()
    const published = { id, title: 'T', goal: 'G', content_language: 'en', status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id }
    expect(await canInsert(c.admin, 'lessons', published, { id })).toBe(false)
    const id2 = crypto.randomUUID()
    expect(await canInsert(c.admin, 'lessons', { id: id2, content_language: 'en', is_deleted: true }, { id: id2 })).toBe(false)
  })
})

describe('lessons: read', () => {
  it('shows a draft to admins only', async () => {
    expect(await readers(c, 'lessons', { id: await draftLesson() })).toEqual(only('admin'))
  })

  it('shows a published lesson to every active member', async () => {
    const { lessonId } = await lessonTree({ publishedBy: c.admin.id })
    expect(await readers(c, 'lessons', { id: lessonId })).toEqual(activeMembers)
  })

  it('returns a deleted lesson to no one, draft or published', async () => {
    const draft = await lessonTree({ deleted: true })
    const published = await lessonTree({ publishedBy: c.admin.id, deleted: true })
    expect(await readers(c, 'lessons', { id: draft.lessonId })).toEqual(only())
    expect(await readers(c, 'lessons', { id: published.lessonId })).toEqual(only())
  })
})

describe('lessons: update', () => {
  it('lets only an active admin change a draft', async () => {
    expect(await updaters(c, 'lessons', async () => ({ id: await draftLesson() }), { title: 'Changed' })).toEqual(only('admin'))
  })

  it('lets an admin publish a draft', async () => {
    const { lessonId } = await lessonTree()
    const at = new Date().toISOString()
    const { error } = await c.admin.client.from('lessons').update({ status: 'published', published_at: at, published_by: c.admin.id }).eq('id', lessonId)
    expect(error).toBeNull()
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'published', published_by: c.admin.id })
  })

  it('refuses every change to a published lesson, for every caller', async () => {
    const make = async () => ({ id: (await lessonTree({ publishedBy: c.admin.id })).lessonId })
    expect(await updaters(c, 'lessons', make, { title: 'Changed' })).toEqual(only())
    expect(await updaters(c, 'lessons', make, { goal: 'Changed' })).toEqual(only())
    expect(await updaters(c, 'lessons', make, { content_language: 'fr' })).toEqual(only())
    expect(await updaters(c, 'lessons', make, { version: 7 })).toEqual(only())
    expect(await updaters(c, 'lessons', make, { published_by: c.member.id })).toEqual(only())
  })

  it('refuses an admin moving a published lesson back to draft', async () => {
    const { lessonId } = await lessonTree({ publishedBy: c.admin.id })
    expect(await canUpdate(c.admin, 'lessons', { id: lessonId }, { status: 'draft', published_at: null, published_by: null })).toBe(false)
  })

  it('lets an admin soft-delete a published lesson, which hides it and keeps its parts', async () => {
    const tree = await lessonTree({ publishedBy: c.admin.id })
    const { error } = await c.admin.client.from('lessons').update({ is_deleted: true }).eq('id', tree.lessonId)
    expect(error).toBeNull()
    expect(await stored('lessons', { id: tree.lessonId })).toMatchObject({ is_deleted: true, deleted_by: c.admin.id, status: 'published', title: 'Lesson' })
    expect((await stored('lessons', { id: tree.lessonId }))?.deleted_at).not.toBeNull()
    expect(await stored('lesson_activities', { id: tree.videoId })).not.toBeNull()
    expect(await canRead(c.admin, 'lessons', { id: tree.lessonId })).toBe(false)
    expect(await canRead(c.member, 'lessons', { id: tree.lessonId })).toBe(false)
  })

  it('refuses a content change bundled with the soft delete of a published lesson', async () => {
    const { lessonId } = await lessonTree({ publishedBy: c.admin.id })
    expect(await canUpdate(c.admin, 'lessons', { id: lessonId }, { is_deleted: true, title: 'Sneaky' })).toBe(false)
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ is_deleted: false, title: 'Lesson' })
  })

  it('lets only an active admin soft-delete a draft', async () => {
    expect(await updaters(c, 'lessons', async () => ({ id: await draftLesson() }), { is_deleted: true })).toEqual(only('admin'))
  })

  it('refuses an admin restoring or changing a deleted lesson', async () => {
    const { lessonId } = await lessonTree({ deleted: true })
    expect(await canUpdate(c.admin, 'lessons', { id: lessonId }, { is_deleted: false })).toBe(false)
    expect(await canUpdate(c.admin, 'lessons', { id: lessonId }, { title: 'Back' })).toBe(false)
  })
})

describe('lessons: delete', () => {
  it('allows no hard delete, draft or published', async () => {
    expect(await deleters(c, 'lessons', async () => ({ id: await draftLesson() }))).toEqual(only())
    expect(await deleters(c, 'lessons', async () => ({ id: (await lessonTree({ publishedBy: c.admin.id })).lessonId }))).toEqual(only())
  })
})

describe('lessons: constraints', () => {
  const adminUpdate = (id: string, patch: Record<string, unknown>) => errorCode(c.admin.client.from('lessons').update(patch).eq('id', id))
  const publishPatch = () => ({ status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id })

  it('limits title to 120 and goal to 500 characters', async () => {
    const id = await draftLesson()
    expect(await adminUpdate(id, { title: 'x'.repeat(121) })).toBe('23514')
    expect(await adminUpdate(id, { goal: 'x'.repeat(501) })).toBe('23514')
    expect(await adminUpdate(id, { title: 'x'.repeat(120), goal: 'x'.repeat(500) })).toBeNull()
  })

  it('lets a draft hold no title and no goal', async () => {
    const id = crypto.randomUUID()
    expect(await canInsert(c.admin, 'lessons', { id, content_language: 'en' }, { id })).toBe(true)
  })

  it('refuses publishing without a non-blank title and goal', async () => {
    expect(await adminUpdate(await draftLesson({ title: '  ' }), publishPatch())).toBe('23514')
    expect(await adminUpdate(await draftLesson({ goal: '' }), publishPatch())).toBe('23514')
    // A NULL title or goal never matches the stored draft in lessons_update, so RLS refuses first.
    expect(await adminUpdate(await draftLesson({ title: null }), publishPatch())).toBe('42501')
    const serviceCode = async (id: string) => (await service.from('lessons').update(publishPatch()).eq('id', id)).error?.code
    expect(await serviceCode(await draftLesson({ title: null }))).toBe('23514')
    expect(await serviceCode(await draftLesson({ goal: null }))).toBe('23514')
  })

  it('sets published_at and published_by exactly when published', async () => {
    const id = await draftLesson()
    expect(await adminUpdate(id, { status: 'published' })).toBe('23514')
    expect(await adminUpdate(id, { status: 'published', published_at: new Date().toISOString() })).toBe('23514')
    expect(await adminUpdate(id, { published_at: new Date().toISOString(), published_by: c.admin.id })).toBe('23514')
    expect(await adminUpdate(id, publishPatch())).toBeNull()
  })

  it('accepts only draft or published as status', async () => {
    expect(await adminUpdate(await draftLesson(), { status: 'archived' })).toBe('23514')
  })

  it('keeps version at least 1', async () => {
    expect(await adminUpdate(await draftLesson(), { version: 0 })).toBe('23514')
  })

  it('requires content_language as a language tag', async () => {
    const id = crypto.randomUUID()
    expect(await errorCode(c.admin.client.from('lessons').insert({ id }))).toBe('23502')
    expect(await errorCode(c.admin.client.from('lessons').insert({ id, content_language: 'Vietnamese' }))).toBe('23514')
  })

  it('never returns a published lesson to draft, for any role', async () => {
    const id = await draftLesson()
    await publish(id, c.admin.id)
    const { error } = await service.from('lessons').update({ status: 'draft', published_at: null, published_by: null }).eq('id', id)
    expect(error?.code).toBe('23514')
  })

  it('keeps is_deleted and deleted_at in agreement through the system', async () => {
    const id = await draftLesson()
    await update('lessons', { id }, { is_deleted: true })
    expect((await stored('lessons', { id }))?.deleted_at).not.toBeNull()
  })
})
