import { startLessonUpdate } from '@/features/lessons/services/lesson-sharing'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDraft, deleteDraft, listMyLessons } from '@/features/lessons/services/member-lessons'
import { callers, draftLesson, lessonTree, share, stored, update, type Callers } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

describe('createDraft (E11-REQ-11)', () => {
  it('creates an empty draft whose author is the caller, in the given content language', async () => {
    const r = await createDraft(c.member.client, c.member.id, 'vi')
    if (!r.success) throw new Error('draft expected')
    expect(await stored('lessons', { id: r.data.id })).toMatchObject({
      created_by: c.member.id,
      status: 'draft',
      title: null,
      goal: null,
      content_language: 'vi',
      version: 1,
    })
  })

  it('works for an admin as for any member, and refuses a suspended and a removed member', async () => {
    expect((await createDraft(c.admin.client, c.admin.id, 'en')).success).toBe(true)
    expect(await createDraft(c.suspended.client, c.suspended.id, 'en')).toEqual({ success: false, error: 'forbidden' })
    expect(await createDraft(c.removed.client, c.removed.id, 'en')).toEqual({ success: false, error: 'forbidden' })
  })
})

describe('listMyLessons (E11-REQ-13)', () => {
  it("lists only the member's own lessons, the newest first, in every status", async () => {
    const author = c.other
    const older = await draftLesson({ created_by: author.id, title: 'Older' })
    const newer = await draftLesson({ created_by: author.id, title: null })
    const shared = await draftLesson({ created_by: author.id, title: 'Shared' })
    await share(shared)
    const theirs = await draftLesson({ created_by: c.member.id, title: 'Not yours' })
    await share(theirs)
    const gone = await draftLesson({ created_by: author.id, title: 'Gone' })
    await update('lessons', { id: gone }, { is_deleted: true })

    const r = await listMyLessons(author.client, author.id)
    if (!r.success) throw new Error('list expected')
    const mine = r.data.filter((l) => [older, newer, shared, theirs, gone].includes(l.id))
    expect(mine).toEqual([
      { id: shared, title: 'Shared', state: 'waiting', edition: 1 },
      { id: newer, title: '', state: 'draft', edition: 1 },
      { id: older, title: 'Older', state: 'draft', edition: 1 },
    ])
  })

  it('lists no lesson of another member, shared or not', async () => {
    const draft = await draftLesson({ created_by: c.member.id })
    const r = await listMyLessons(c.other.client, c.other.id)
    expect(r.success && r.data.map((l) => l.id)).not.toContain(draft)
  })
})

describe('an update in listMyLessons', () => {
  it('names its lesson, and is a draft until sent, then waits, then carries the decline', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    const started = await startLessonUpdate(c.member.client, c.member.id, t.lessonId)
    if (!started.success) throw new Error(started.error)
    const id = started.data.id
    const row = async () => {
      const r = await listMyLessons(c.member.client, c.member.id)
      return r.success ? r.data.find((l) => l.id === id) : undefined
    }
    expect(await row()).toMatchObject({ state: 'draft', updates: t.lessonId, edition: 1 })
    const p_version = (await stored('lessons', { id }))!.version as number
    await c.member.client.rpc('share_lesson', { p_lesson: id, p_version })
    expect(await row()).toMatchObject({ state: 'waiting' })
    await c.admin.client.rpc('decline_lesson', { p_lesson: id, p_version, p_note: 'Fix' })
    expect(await row()).toMatchObject({ state: 'declined', note: 'Fix' })
    expect((await deleteDraft(c.member.client, c.member.id, id)).success).toBe(true)
  })
})

describe('deleteDraft (E11-REQ-14)', () => {
  it("deletes the author's own draft, which no list returns afterwards", async () => {
    const id = await draftLesson({ created_by: c.member.id })
    expect(await deleteDraft(c.member.client, c.member.id, id)).toEqual({ success: true, data: null })
    expect(await stored('lessons', { id })).toMatchObject({ is_deleted: true, deleted_by: c.member.id })
    const r = await listMyLessons(c.member.client, c.member.id)
    expect(r.success && r.data.map((l) => l.id)).not.toContain(id)
    expect(await deleteDraft(c.member.client, c.member.id, id)).toEqual({ success: false, error: 'not_found' })
  })

  it("refuses another member's draft, an admin's too, and a lesson that has left draft", async () => {
    const id = await draftLesson({ created_by: c.member.id })
    expect(await deleteDraft(c.other.client, c.other.id, id)).toEqual({ success: false, error: 'not_found' })
    expect(await deleteDraft(c.admin.client, c.admin.id, id)).toEqual({ success: false, error: 'not_found' })
    const shared = await draftLesson({ created_by: c.member.id })
    await share(shared)
    expect(await deleteDraft(c.member.client, c.member.id, shared)).toEqual({ success: false, error: 'not_found' })
    expect(await stored('lessons', { id })).toMatchObject({ is_deleted: false })
    expect(await stored('lessons', { id: shared })).toMatchObject({ is_deleted: false })
  })

  it('refuses a suspended author', async () => {
    const id = await draftLesson({ created_by: c.suspended.id })
    expect(await deleteDraft(c.suspended.client, c.suspended.id, id)).toEqual({ success: false, error: 'not_found' })
  })
})
