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
  share,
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
  it('lets every active member create a draft, and no one else', async () => {
    expect(await inserters(c, 'lessons', newRow)).toEqual(activeMembers)
  })

  it('sets the author from the session and starts at draft, version 1', async () => {
    const { row, key } = await newRow()
    expect(await canInsert(c.member, 'lessons', row, key)).toBe(true)
    expect(await stored('lessons', key)).toMatchObject({
      status: 'draft',
      version: 1,
      created_by: c.member.id,
      is_deleted: false,
      shared_at: null,
    })
  })

  it('refuses a client that names another author, a status, or a deleted lesson', async () => {
    const id = crypto.randomUUID()
    expect(
      await errorCode(c.member.client.from('lessons').insert({ id, content_language: 'en', created_by: c.other.id })),
    ).toBe('42501')
    expect(
      await errorCode(c.member.client.from('lessons').insert({ id, content_language: 'en', status: 'shared' })),
    ).toBe('42501')
    const id2 = crypto.randomUUID()
    expect(
      await canInsert(c.member, 'lessons', { id: id2, content_language: 'en', is_deleted: true }, { id: id2 }),
    ).toBe(false)
  })
})

describe('lessons: read', () => {
  it('shows a draft to its author only, an admin who is not the author included', async () => {
    expect(await readers(c, 'lessons', { id: await draftLesson({ created_by: c.member.id }) })).toEqual(only('member'))
  })

  it('shows no part of a draft to another member or to an admin', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await readers(c, 'lesson_activities', { id: t.videoId })).toEqual(only('member'))
    expect(await readers(c, 'quiz_questions', { id: t.questionId })).toEqual(only('member'))
    expect(await readers(c, 'quiz_question_keys', { question_id: t.questionId })).toEqual(only('member'))
    expect(await readers(c, 'lesson_sources', { id: t.sourceId })).toEqual(only('member'))
  })

  it('shows a shared lesson and its parts to the author, an admin and a member who accepted it, its key and sources to the author and an admin', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    const parts = async () => [
      await readers(c, 'lessons', { id: t.lessonId }),
      await readers(c, 'lesson_activities', { id: t.videoId }),
      await readers(c, 'quiz_questions', { id: t.questionId }),
    ]
    for (const found of await parts()) expect(found).toEqual(only('member', 'admin'))
    expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: t.lessonId })).error).toBeNull()
    for (const found of await parts()) expect(found).toEqual(activeMembers)
    expect(await readers(c, 'quiz_question_keys', { question_id: t.questionId })).toEqual(only('member', 'admin'))
    expect(await readers(c, 'lesson_sources', { id: t.sourceId })).toEqual(only('member', 'admin'))
  })

  it('shows a published lesson to every active member', async () => {
    const { lessonId } = await lessonTree({ publishedBy: c.admin.id })
    expect(await readers(c, 'lessons', { id: lessonId })).toEqual(activeMembers)
  })

  it('returns a deleted lesson to no one, in any status', async () => {
    const draft = await lessonTree({ authorId: c.member.id, deleted: true })
    const shared = await lessonTree({ authorId: c.member.id, shared: true, deleted: true })
    const published = await lessonTree({ publishedBy: c.admin.id, deleted: true })
    for (const t of [draft, shared, published]) expect(await readers(c, 'lessons', { id: t.lessonId })).toEqual(only())
  })
})

describe('lessons: update', () => {
  it('lets only the author change a draft', async () => {
    expect(
      await updaters(c, 'lessons', async () => ({ id: await draftLesson({ created_by: c.member.id }) }), {
        title: 'Changed',
      }),
    ).toEqual(only('member'))
  })

  it('refuses a member any change of status, publication columns or author', async () => {
    const id = await draftLesson({ created_by: c.member.id })
    const at = new Date().toISOString()
    expect(
      await errorCode(c.member.client.from('lessons').update({ status: 'shared', shared_at: at }).eq('id', id)),
    ).toBe('42501')
    expect(await errorCode(c.member.client.from('lessons').update({ status: 'published' }).eq('id', id))).toBe('42501')
    expect(await errorCode(c.member.client.from('lessons').update({ published_by: c.member.id }).eq('id', id))).toBe(
      '42501',
    )
    expect(await errorCode(c.member.client.from('lessons').update({ created_by: c.other.id }).eq('id', id))).toBe(
      '42501',
    )
    expect(await stored('lessons', { id })).toMatchObject({ status: 'draft', created_by: c.member.id })
  })

  it('keeps the author through any write, even from the owner connection', async () => {
    const id = await draftLesson({ created_by: c.member.id })
    await update('lessons', { id }, { created_by: c.other.id, title: 'Edited' })
    expect(await stored('lessons', { id })).toMatchObject({ created_by: c.member.id, title: 'Edited' })
  })

  it('refuses every change to a shared or published lesson, for every caller', async () => {
    const shared = async () => ({ id: (await lessonTree({ authorId: c.member.id, shared: true })).lessonId })
    const published = async () => ({
      id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).lessonId,
    })
    for (const make of [shared, published]) {
      expect(await updaters(c, 'lessons', make, { title: 'Changed' })).toEqual(only())
      expect(await updaters(c, 'lessons', make, { goal: 'Changed' })).toEqual(only())
      expect(await updaters(c, 'lessons', make, { content_language: 'fr' })).toEqual(only())
      expect(await updaters(c, 'lessons', make, { version: 7 })).toEqual(only())
    }
  })

  it('refuses moving a shared lesson back to draft, from a member and from the owner connection', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await canUpdate(c.member, 'lessons', { id: lessonId }, { status: 'draft' })).toBe(false)
    const { error } = await service.from('lessons').update({ status: 'draft', shared_at: null }).eq('id', lessonId)
    expect(error?.code).toBe('23514')
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ status: 'shared' })
  })

  it('refuses an admin moving a published lesson back to draft or to shared', async () => {
    const { lessonId } = await lessonTree({ publishedBy: c.admin.id })
    expect(
      await canUpdate(
        c.admin,
        'lessons',
        { id: lessonId },
        { status: 'draft', published_at: null, published_by: null },
      ),
    ).toBe(false)
    expect(await canUpdate(c.admin, 'lessons', { id: lessonId }, { status: 'shared' })).toBe(false)
  })

  it('lets an admin soft-delete a published or shared lesson, which hides it and keeps its parts', async () => {
    for (const state of [{ publishedBy: c.admin.id }, { shared: true }]) {
      const tree = await lessonTree({ authorId: c.member.id, ...state })
      const { error } = await c.admin.client.from('lessons').update({ is_deleted: true }).eq('id', tree.lessonId)
      expect(error).toBeNull()
      expect(await stored('lessons', { id: tree.lessonId })).toMatchObject({
        is_deleted: true,
        deleted_by: c.admin.id,
        title: 'Lesson',
      })
      expect((await stored('lessons', { id: tree.lessonId }))?.deleted_at).not.toBeNull()
      expect(await stored('lesson_activities', { id: tree.videoId })).not.toBeNull()
      expect(await canRead(c.admin, 'lessons', { id: tree.lessonId })).toBe(false)
      expect(await canRead(c.member, 'lessons', { id: tree.lessonId })).toBe(false)
    }
  })

  it('lets the author soft-delete a draft or a shared lesson, and no one else', async () => {
    const draft = async () => ({ id: await draftLesson({ created_by: c.member.id }) })
    const shared = async () => ({ id: (await lessonTree({ authorId: c.member.id, shared: true })).lessonId })
    expect(await updaters(c, 'lessons', draft, { is_deleted: true })).toEqual(only('member'))
    expect(await updaters(c, 'lessons', shared, { is_deleted: true })).toEqual(only('member', 'admin'))
  })

  it('refuses the author deleting a published lesson', async () => {
    const make = async () => ({ id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).lessonId })
    expect(await canUpdate(c.member, 'lessons', await make(), { is_deleted: true })).toBe(false)
  })

  it('refuses a content change bundled with the soft delete of a shared or published lesson', async () => {
    for (const state of [{ shared: true }, { publishedBy: c.admin.id }]) {
      const { lessonId } = await lessonTree({ authorId: c.member.id, ...state })
      expect(await canUpdate(c.admin, 'lessons', { id: lessonId }, { is_deleted: true, title: 'Sneaky' })).toBe(false)
      expect(await canUpdate(c.member, 'lessons', { id: lessonId }, { is_deleted: true, title: 'Sneaky' })).toBe(false)
      expect(await stored('lessons', { id: lessonId })).toMatchObject({ is_deleted: false, title: 'Lesson' })
    }
  })

  it('refuses restoring or changing a deleted lesson', async () => {
    const { lessonId } = await lessonTree({ authorId: c.member.id, deleted: true })
    expect(await canUpdate(c.member, 'lessons', { id: lessonId }, { is_deleted: false })).toBe(false)
    expect(await canUpdate(c.member, 'lessons', { id: lessonId }, { title: 'Back' })).toBe(false)
  })

  it('lets the owner connection publish a draft, directly or through shared', async () => {
    const direct = await draftLesson()
    await publish(direct, c.admin.id)
    const via = await draftLesson()
    await share(via)
    await publish(via, c.admin.id)
    expect(await stored('lessons', { id: direct })).toMatchObject({ status: 'published' })
    expect(await stored('lessons', { id: via })).toMatchObject({ status: 'published' })
    expect((await stored('lessons', { id: via }))?.shared_at).not.toBeNull()
  })
})

describe('lessons: delete', () => {
  it('allows no hard delete, draft or published', async () => {
    expect(await deleters(c, 'lessons', async () => ({ id: await draftLesson({ created_by: c.member.id }) }))).toEqual(
      only(),
    )
    expect(
      await deleters(c, 'lessons', async () => ({ id: (await lessonTree({ publishedBy: c.admin.id })).lessonId })),
    ).toEqual(only())
  })
})

describe('lessons: constraints', () => {
  // The owner connection is the one that can write status and publication columns, so it checks the constraints.
  const ownerUpdate = async (id: string, patch: Record<string, unknown>) =>
    (await service.from('lessons').update(patch).eq('id', id)).error?.code ?? null
  const memberUpdate = (id: string, patch: Record<string, unknown>) =>
    errorCode(c.member.client.from('lessons').update(patch).eq('id', id))
  const publishPatch = () => ({ status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id })
  const sharePatch = () => ({ status: 'shared', shared_at: new Date().toISOString() })

  it('limits title to 120 and goal to 500 characters', async () => {
    const id = await draftLesson({ created_by: c.member.id })
    expect(await memberUpdate(id, { title: 'x'.repeat(121) })).toBe('23514')
    expect(await memberUpdate(id, { goal: 'x'.repeat(501) })).toBe('23514')
    expect(await memberUpdate(id, { title: 'x'.repeat(120), goal: 'x'.repeat(500) })).toBeNull()
  })

  it('lets a draft hold no title and no goal', async () => {
    const id = crypto.randomUUID()
    expect(await canInsert(c.member, 'lessons', { id, content_language: 'en' }, { id })).toBe(true)
  })

  it('refuses sharing or publishing without a non-blank title and goal', async () => {
    for (const patch of [sharePatch(), publishPatch()]) {
      expect(await ownerUpdate(await draftLesson({ title: '  ' }), patch)).toBe('23514')
      expect(await ownerUpdate(await draftLesson({ goal: '' }), patch)).toBe('23514')
      expect(await ownerUpdate(await draftLesson({ title: null }), patch)).toBe('23514')
      expect(await ownerUpdate(await draftLesson({ goal: null }), patch)).toBe('23514')
    }
  })

  it('sets published_at and published_by exactly when published', async () => {
    const id = await draftLesson()
    expect(await ownerUpdate(id, { status: 'published' })).toBe('23514')
    expect(await ownerUpdate(id, { status: 'published', published_at: new Date().toISOString() })).toBe('23514')
    expect(await ownerUpdate(id, { published_at: new Date().toISOString(), published_by: c.admin.id })).toBe('23514')
    expect(await ownerUpdate(id, publishPatch())).toBeNull()
  })

  it('sets shared_at exactly while shared, and keeps it once published', async () => {
    const id = await draftLesson()
    expect(await ownerUpdate(id, { status: 'shared' })).toBe('23514')
    expect(await ownerUpdate(id, { shared_at: new Date().toISOString() })).toBe('23514')
    expect(await ownerUpdate(id, sharePatch())).toBeNull()
    expect(await ownerUpdate(id, publishPatch())).toBeNull()
    expect((await stored('lessons', { id }))?.shared_at).not.toBeNull()
  })

  it('sets the decline columns together, only while shared, with a note of 1 to 500 characters', async () => {
    const draft = await draftLesson()
    const decline = { declined_at: new Date().toISOString(), declined_by: c.admin.id, decline_note: 'Needs work' }
    expect(await ownerUpdate(draft, decline)).toBe('23514')
    const id = await draftLesson()
    await share(id)
    expect(await ownerUpdate(id, { declined_at: decline.declined_at })).toBe('23514')
    expect(await ownerUpdate(id, { ...decline, decline_note: '' })).toBe('23514')
    expect(await ownerUpdate(id, { ...decline, decline_note: 'x'.repeat(501) })).toBe('23514')
    expect(await ownerUpdate(id, decline)).toBeNull()
    expect(await ownerUpdate(id, publishPatch())).toBe('23514')
  })

  it('accepts only draft, shared or published as status', async () => {
    expect(await ownerUpdate(await draftLesson(), { status: 'archived' })).toBe('23514')
  })

  it('keeps version at least 1', async () => {
    expect(await memberUpdate(await draftLesson({ created_by: c.member.id }), { version: 0 })).toBe('23514')
  })

  it('requires content_language as a language tag', async () => {
    const id = crypto.randomUUID()
    expect(await errorCode(c.member.client.from('lessons').insert({ id }))).toBe('23502')
    expect(await errorCode(c.member.client.from('lessons').insert({ id, content_language: 'Vietnamese' }))).toBe(
      '23514',
    )
  })

  it('never returns a published lesson to draft or shared, for any role', async () => {
    const id = await draftLesson()
    await publish(id, c.admin.id)
    expect(await ownerUpdate(id, { status: 'draft', published_at: null, published_by: null })).toBe('23514')
    expect(
      await ownerUpdate(id, {
        status: 'shared',
        published_at: null,
        published_by: null,
        shared_at: new Date().toISOString(),
      }),
    ).toBe('23514')
  })

  it('keeps is_deleted and deleted_at in agreement through the system', async () => {
    const id = await draftLesson()
    await update('lessons', { id }, { is_deleted: true })
    expect((await stored('lessons', { id }))?.deleted_at).not.toBeNull()
  })
})
