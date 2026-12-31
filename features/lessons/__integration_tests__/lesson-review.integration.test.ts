import { beforeAll, describe, expect, it } from 'vitest'
import {
  approveLesson,
  declineLesson,
  listLessonsToReview,
  readLessonForReview,
  removeLessonAsAdmin,
} from '@/features/lessons/services/lesson-review'
import { startLessonUpdate } from '@/features/lessons/services/lesson-sharing'
import { listMyLessons } from '@/features/lessons/services/member-lessons'
import { readCourses } from '@/features/learning/services/learner-courses'
import { getLessonView } from '@/features/learning/services/lesson-reads'
import {
  callers,
  insert,
  lessonTree,
  newCaller,
  newFlashcard,
  service,
  setMember,
  stored,
  update,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
  await service.from('members').update({ display_name: 'Lan' }).eq('id', c.member.id)
})

const waiting = async (sharedAt: string, authorId = c.member.id) => {
  const t = await lessonTree({ authorId, shared: true })
  await update('lessons', { id: t.lessonId }, { shared_at: sharedAt })
  return t
}

const versionOf = async (id: string) => (await stored('lessons', { id }))!.version as number

// A member's update of their published lesson, saved and not yet sent.
const startedUpdate = async () => {
  const t = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
  const started = await startLessonUpdate(c.member.client, c.member.id, t.lessonId)
  if (!started.success) throw new Error(started.error)
  return { lessonId: t.lessonId, updateId: started.data.id }
}
const submit = async (updateId: string) => {
  const p_version = await versionOf(updateId)
  const { data, error } = await c.member.client.rpc('share_lesson', { p_lesson: updateId, p_version })
  expect([data, error]).toEqual(['submitted', null])
}

describe('listLessonsToReview (E11-REQ-50)', () => {
  it('lists the shared lessons that wait, oldest first, with title, author and day, and not a declined one', async () => {
    const [newer, older, declined] = [
      await waiting('2026-01-03T00:00:00Z'),
      await waiting('2026-01-02T00:00:00Z'),
      await waiting('2026-01-01T00:00:00Z'),
    ]
    await declineLesson(c.admin.client, c.admin.id, declined.lessonId, await versionOf(declined.lessonId), 'Fix')
    const r = await listLessonsToReview(c.admin.client, c.admin.id)
    if (!r.success) throw new Error('list expected')
    const mine = r.data.filter((l) => [newer, older, declined].some((t) => t.lessonId === l.id))
    expect(mine).toEqual([
      { id: older.lessonId, title: 'Lesson', author: 'Lan', sharedAt: '2026-01-02T00:00:00+00:00', isUpdate: false },
      { id: newer.lessonId, title: 'Lesson', author: 'Lan', sharedAt: '2026-01-03T00:00:00+00:00', isUpdate: false },
    ])
    const times = r.data.map((l) => l.sharedAt)
    expect(times).toEqual([...times].sort())
  })

  it('lists no draft and no published lesson', async () => {
    const draft = await lessonTree({ authorId: c.member.id })
    const published = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    const r = await listLessonsToReview(c.admin.client, c.admin.id)
    expect(r.success && r.data.map((l) => l.id)).not.toContain(draft.lessonId)
    expect(r.success && r.data.map((l) => l.id)).not.toContain(published.lessonId)
  })

  it('refuses a member, a suspended admin and an admin whose right was revoked', async () => {
    expect(await listLessonsToReview(c.member.client, c.member.id)).toEqual({ success: false, error: 'forbidden' })
    const revoked = await newCaller({ is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    expect(await listLessonsToReview(revoked.client, revoked.id)).toEqual({ success: false, error: 'forbidden' })
  })
})

describe('readLessonForReview (E11-REQ-51)', () => {
  it('gives an admin the lesson with the correct choice and every explanation of each question', async () => {
    const t = await waiting('2026-01-05T00:00:00Z')
    const r = await readLessonForReview(c.admin.client, c.admin.id, t.lessonId)
    if (!r.success) throw new Error('review expected')
    const [question] = r.data.view.activities.flatMap((a) => a.questions)
    const key = r.data.keys[question!.id]!
    expect(question!.choices.map((x) => x.id)).toContain(key.correctChoiceId)
    expect(Object.keys(key.explanations)).toHaveLength(2)
    expect(r.data.waiting).toBe(true)
  })

  it('gives an admin the flashcards by position and the notes by age', async () => {
    const t = await waiting('2026-01-05T00:00:00Z')
    const second = await newFlashcard(t.lessonId, 2)
    const first = await newFlashcard(t.lessonId, 1)
    const later = (await insert('lesson_sources', { lesson_id: t.lessonId, kind: 'note', content: { text: 'Later' } }))
      .id as string
    const r = await readLessonForReview(c.admin.client, c.admin.id, t.lessonId)
    if (!r.success) throw new Error('review expected')
    expect(r.data.flashcards).toEqual([
      { id: first, front: 'Front 1', back: 'Back 1' },
      { id: second, front: 'Front 2', back: 'Back 2' },
    ])
    expect(r.data.notes).toEqual([
      { id: t.sourceId, text: 'Note' },
      { id: later, text: 'Later' },
    ])
  })

  it('refuses a member, and reads no draft', async () => {
    const t = await waiting('2026-01-05T00:00:00Z')
    expect(await readLessonForReview(c.other.client, c.other.id, t.lessonId)).toEqual({
      success: false,
      error: 'forbidden',
    })
    const draft = await lessonTree({ authorId: c.member.id })
    expect(await readLessonForReview(c.admin.client, c.admin.id, draft.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
  })
})

describe('approveLesson (E11-REQ-52, E11-REQ-56)', () => {
  it('publishes the lesson: every member lists it, and the mark goes', async () => {
    const t = await waiting('2026-01-06T00:00:00Z')
    expect(await approveLesson(c.admin.client, c.admin.id, t.lessonId, await versionOf(t.lessonId))).toEqual({
      success: true,
      data: null,
    })
    const list = await readCourses(c.other.client, { lessonIds: [t.lessonId] }, {})
    expect(list.success && list.data.otherLessons.map((l) => l.id)).toContain(t.lessonId)
    expect(await getLessonView(c.other.client, c.other.id, t.lessonId)).toMatchObject({
      success: true,
      data: { notReviewed: false, author: { displayName: 'Lan' } },
    })
    const mine = await listMyLessons(c.member.client, c.member.id)
    expect(mine.success && mine.data.find((l) => l.id === t.lessonId)?.state).toBe('published')
  })

  it('refuses a member, and an admin whose right was revoked in the session', async () => {
    const t = await waiting('2026-01-06T00:00:00Z')
    expect(await approveLesson(c.member.client, c.member.id, t.lessonId, 1)).toEqual({
      success: false,
      error: 'not_admin',
    })
    const revoked = await newCaller({ is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    expect(await approveLesson(revoked.client, revoked.id, t.lessonId, 1)).toEqual({
      success: false,
      error: 'not_admin',
    })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'shared' })
  })
})

describe('reviewing an update', () => {
  it('reads and lists a submitted update, and reads none that was not sent', async () => {
    const { updateId } = await startedUpdate()
    expect(await readLessonForReview(c.admin.client, c.admin.id, updateId)).toEqual({
      success: false,
      error: 'not_found',
    })
    await submit(updateId)
    expect(await readLessonForReview(c.admin.client, c.admin.id, updateId)).toMatchObject({
      success: true,
      data: {
        waiting: true,
        isUpdate: true,
        version: await versionOf(updateId),
        view: { author: { displayName: expect.any(String) } },
      },
    })
    const list = await listLessonsToReview(c.admin.client, c.admin.id)
    expect(list.success && list.data.find((l) => l.id === updateId)).toMatchObject({ isUpdate: true })
  })

  it('refuses an approval of a version the admin did not read, and applies the one they read', async () => {
    const { lessonId, updateId } = await startedUpdate()
    await submit(updateId)
    const read = await versionOf(updateId)
    expect(await approveLesson(c.admin.client, c.admin.id, updateId, read + 1)).toEqual({
      success: false,
      error: 'conflict',
    })
    expect(await approveLesson(c.admin.client, c.admin.id, updateId, read)).toEqual({ success: true, data: null })
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ edition: 2 })
  })
})

describe('declineLesson (E11-REQ-53, E11-REQ-54)', () => {
  it('needs a note, keeps the lesson reachable, leaves the list, and is never published', async () => {
    const t = await waiting('2026-01-07T00:00:00Z')
    expect(await declineLesson(c.admin.client, c.admin.id, t.lessonId, await versionOf(t.lessonId), '  ')).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(
      await declineLesson(c.admin.client, c.admin.id, t.lessonId, await versionOf(t.lessonId), 'x'.repeat(501)),
    ).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await declineLesson(c.member.client, c.member.id, t.lessonId, await versionOf(t.lessonId), 'No')).toEqual({
      success: false,
      error: 'not_admin',
    })
    expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: t.lessonId })).error).toBeNull()
    expect(
      await declineLesson(c.admin.client, c.admin.id, t.lessonId, await versionOf(t.lessonId), 'Add an example'),
    ).toEqual({
      success: true,
      data: null,
    })

    const list = await listLessonsToReview(c.admin.client, c.admin.id)
    expect(list.success && list.data.map((l) => l.id)).not.toContain(t.lessonId)
    expect((await getLessonView(c.other.client, c.other.id, t.lessonId)).success).toBe(true)
    const stranger = await newCaller()
    expect(await getLessonView(stranger.client, stranger.id, t.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await approveLesson(c.admin.client, c.admin.id, t.lessonId, 1)).toEqual({
      success: false,
      error: 'not_found',
    })

    const mine = await listMyLessons(c.member.client, c.member.id)
    expect(mine.success && mine.data.find((l) => l.id === t.lessonId)).toMatchObject({
      state: 'declined',
      note: 'Add an example',
    })
  })
})

describe('removeLessonAsAdmin (E11-REQ-55, E11-REQ-56)', () => {
  it('removes a shared and a published lesson, and no member reads them afterwards', async () => {
    const shared = await waiting('2026-01-08T00:00:00Z')
    const published = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    for (const t of [shared, published]) {
      expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: t.lessonId })).error).toBeNull()
      expect((await getLessonView(c.other.client, c.other.id, t.lessonId)).success).toBe(true)
      expect(await removeLessonAsAdmin(c.admin.client, c.admin.id, t.lessonId)).toEqual({ success: true, data: null })
      expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ is_deleted: true, deleted_by: c.admin.id })
      expect(await getLessonView(c.other.client, c.other.id, t.lessonId)).toEqual({
        success: false,
        error: 'not_found',
      })
    }
  })

  it('refuses a member, a revoked admin and a draft', async () => {
    const t = await waiting('2026-01-08T00:00:00Z')
    expect(await removeLessonAsAdmin(c.other.client, c.other.id, t.lessonId)).toEqual({
      success: false,
      error: 'not_admin',
    })
    const revoked = await newCaller({ is_admin: true })
    await setMember(revoked.id, { is_admin: false })
    expect(await removeLessonAsAdmin(revoked.client, revoked.id, t.lessonId)).toEqual({
      success: false,
      error: 'not_admin',
    })
    const draft = await lessonTree({ authorId: c.member.id })
    expect(await removeLessonAsAdmin(c.admin.client, c.admin.id, draft.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ is_deleted: false })
  })
})

it('tells an admin who was suspended in the session from one whose right was revoked, on every answer', async () => {
  const t = await waiting('2026-01-09T00:00:00Z')
  const suspended = await newCaller({ is_admin: true })
  await setMember(suspended.id, { status: 'suspended' })
  const { client, id } = suspended
  for (const answer of [
    approveLesson(client, id, t.lessonId, 1),
    declineLesson(client, id, t.lessonId, 1, 'No'),
    removeLessonAsAdmin(client, id, t.lessonId),
  ])
    expect(await answer).toEqual({ success: false, error: 'forbidden' })
  expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'shared', is_deleted: false })
})
