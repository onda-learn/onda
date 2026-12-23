import { beforeAll, describe, expect, it } from 'vitest'
import { copyLesson, removeSharedLesson, shareLesson } from '@/features/lessons/services/lesson-sharing'
import { listMyLessons } from '@/features/lessons/services/member-lessons'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { callers, draftLesson, insert, lessonTree, stored, videoContent, type Callers } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

describe('shareLesson (E11-REQ-40, E11-REQ-45)', () => {
  it('names each unmet rule and moves nothing', async () => {
    const id = await draftLesson({ created_by: c.member.id, title: null, goal: null })
    await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 1, content: { source: 'link', url: 'not a link', provider: 'youtube' } })
    const r = await shareLesson(c.member.client, c.member.id, id)
    expect(r).toEqual({ success: true, data: { outcome: 'unmet', rules: ['lesson_title', 'lesson_goal', 'lesson_has_quiz', 'video_source'] } })
    expect(await stored('lessons', { id })).toMatchObject({ status: 'draft', shared_at: null })
  })

  it('names a missing quiz, and a quiz with no question', async () => {
    const id = await draftLesson({ created_by: c.member.id })
    await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 1, content: videoContent })
    expect(await shareLesson(c.member.client, c.member.id, id)).toEqual({ success: true, data: { outcome: 'unmet', rules: ['lesson_has_quiz'] } })
    await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2 })
    expect(await shareLesson(c.member.client, c.member.id, id)).toEqual({ success: true, data: { outcome: 'unmet', rules: ['quiz_has_question'] } })
  })

  it('shares a valid draft, which the author then cannot save', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await shareLesson(c.member.client, c.member.id, t.lessonId)).toEqual({ success: true, data: { outcome: 'shared' } })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'shared' })
    await c.member.client.from('lessons').update({ title: 'Late save' }).eq('id', t.lessonId)
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ title: 'Lesson' })
    expect(await shareLesson(c.member.client, c.member.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
  })

  it('publishes in the same step when the author is an admin', async () => {
    const t = await lessonTree({ authorId: c.admin.id })
    expect(await shareLesson(c.admin.client, c.admin.id, t.lessonId)).toEqual({ success: true, data: { outcome: 'published' } })
    const list = await listLessons(c.other.client, c.other.id)
    expect(list.success && list.data.otherLessons.map((l) => l.id)).toContain(t.lessonId)
  })

  it('refuses another member\'s draft, an admin who is not the author, and a suspended author', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await shareLesson(c.other.client, c.other.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await shareLesson(c.admin.client, c.admin.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    const mine = await lessonTree({ authorId: c.suspended.id })
    expect(await shareLesson(c.suspended.client, c.suspended.id, mine.lessonId)).toEqual({ success: false, error: 'forbidden' })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'draft' })
  })
})

describe('a shared lesson is hidden (E11-REQ-43)', () => {
  it('is in the author\'s My lessons only, and in no list of another member', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await shareLesson(c.member.client, c.member.id, t.lessonId)
    const mine = await listMyLessons(c.member.client, c.member.id)
    expect(mine.success && mine.data.find((l) => l.id === t.lessonId)).toMatchObject({ state: 'waiting' })
    for (const who of [c.member, c.other, c.admin]) {
      const list = await listLessons(who.client, who.id)
      expect(list.success && list.data.otherLessons.map((l) => l.id)).not.toContain(t.lessonId)
      const theirs = await listMyLessons(who.client, who.id)
      if (who !== c.member) expect(theirs.success && theirs.data.map((l) => l.id)).not.toContain(t.lessonId)
    }
  })
})

describe('copyLesson (E11-REQ-46)', () => {
  it('copies a shared lesson into a new draft that the author edits and shares again', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await shareLesson(c.member.client, c.member.id, t.lessonId)
    const copy = await copyLesson(c.member.client, c.member.id, t.lessonId)
    if (!copy.success) throw new Error('copy expected')
    expect(await stored('lessons', { id: copy.data.id })).toMatchObject({ status: 'draft', created_by: c.member.id })
    expect(await shareLesson(c.member.client, c.member.id, copy.data.id)).toEqual({ success: true, data: { outcome: 'shared' } })
    expect(copy.data.id).not.toBe(t.lessonId)
  })

  it('refuses another member and a suspended one', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await copyLesson(c.other.client, c.other.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await copyLesson(c.suspended.client, c.suspended.id, t.lessonId)).toEqual({ success: false, error: 'forbidden' })
  })
})

describe('removeSharedLesson (E11-REQ-47)', () => {
  it('removes the author\'s shared lesson, which no member then reads', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await removeSharedLesson(c.member.client, c.member.id, t.lessonId)).toEqual({ success: true, data: null })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ is_deleted: true, deleted_by: c.member.id })
    expect((await c.other.client.from('lessons').select('id').eq('id', t.lessonId)).data).toEqual([])
    expect(await removeSharedLesson(c.member.client, c.member.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
  })

  it('refuses another member, an admin through this path, a draft and a published lesson', async () => {
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await removeSharedLesson(c.other.client, c.other.id, shared.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await removeSharedLesson(c.admin.client, c.admin.id, shared.lessonId)).toEqual({ success: false, error: 'not_found' })
    const draft = await lessonTree({ authorId: c.member.id })
    expect(await removeSharedLesson(c.member.client, c.member.id, draft.lessonId)).toEqual({ success: false, error: 'not_found' })
    const published = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    expect(await removeSharedLesson(c.member.client, c.member.id, published.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await stored('lessons', { id: shared.lessonId })).toMatchObject({ is_deleted: false })
  })
})
