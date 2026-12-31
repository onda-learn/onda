import { beforeAll, describe, expect, it } from 'vitest'
import { lessonImageFacts } from '@/server/privileged/slide-images'
import { copyLesson, removeSharedLesson, shareLesson } from '@/features/lessons/services/lesson-sharing'
import { listMyLessons } from '@/features/lessons/services/member-lessons'
import { readCourses } from '@/features/learning/services/learner-courses'
import {
  callers,
  draftLesson,
  insert,
  lessonTree,
  service,
  stored,
  videoContent,
  type Caller,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
const share = (who: Caller, lessonId: string) =>
  shareLesson(who.client, who.id, lessonId, (contents) => lessonImageFacts(service, contents))
beforeAll(async () => {
  c = await callers()
})

describe('shareLesson (E11-REQ-40, E11-REQ-45)', () => {
  it('names each unmet rule and moves nothing', async () => {
    const id = await draftLesson({ created_by: c.member.id, title: null, goal: null })
    await insert('lesson_activities', {
      lesson_id: id,
      kind: 'video',
      position: 1,
      content: { source: 'link', url: 'not a link', provider: 'youtube' },
    })
    const r = await share(c.member, id)
    expect(r).toEqual({
      success: true,
      data: {
        outcome: 'unmet',
        rules: ['lesson_title', 'lesson_goal', 'lesson_has_quiz', 'video_source'],
        unmet: expect.any(Array),
      },
    })
    expect(await stored('lessons', { id })).toMatchObject({ status: 'draft', shared_at: null })
  })

  it('names a missing quiz, and a quiz with no question', async () => {
    const id = await draftLesson({ created_by: c.member.id })
    await insert('lesson_activities', { lesson_id: id, kind: 'video', position: 1, content: videoContent })
    expect(await share(c.member, id)).toEqual({
      success: true,
      data: { outcome: 'unmet', rules: ['lesson_has_quiz'], unmet: expect.any(Array) },
    })
    await insert('lesson_activities', { lesson_id: id, kind: 'quiz', position: 2 })
    expect(await share(c.member, id)).toEqual({
      success: true,
      data: { outcome: 'unmet', rules: ['quiz_has_question'], unmet: expect.any(Array) },
    })
  })

  it('shares a valid draft, which the author then cannot save', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await share(c.member, t.lessonId)).toEqual({ success: true, data: { outcome: 'shared' } })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'shared' })
    await c.member.client.from('lessons').update({ title: 'Late save' }).eq('id', t.lessonId)
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ title: 'Lesson' })
    expect(await share(c.member, t.lessonId)).toEqual({ success: false, error: 'not_found' })
  })

  it('publishes in the same step when the author is an admin', async () => {
    const t = await lessonTree({ authorId: c.admin.id })
    expect(await share(c.admin, t.lessonId)).toEqual({ success: true, data: { outcome: 'published' } })
    const list = await readCourses(c.other.client, { lessonIds: [t.lessonId] }, {})
    expect(list.success && list.data.otherLessons.map((l) => l.id)).toContain(t.lessonId)
  })

  it("refuses another member's draft, an admin who is not the author, and a suspended author", async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await share(c.other, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await share(c.admin, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    const mine = await lessonTree({ authorId: c.suspended.id })
    expect(await share(c.suspended, mine.lessonId)).toEqual({ success: false, error: 'forbidden' })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'draft' })
  })
})

describe('shareLesson with slide images (E11-REQ-66)', () => {
  const image = (fileId: string) => ({ file_id: fileId, alt: 'A door' })
  async function withSlide(fileId: string) {
    const t = await lessonTree({ authorId: c.member.id })
    await insert('lesson_activities', {
      lesson_id: t.lessonId,
      kind: 'slides',
      position: 3,
      content: { slides: [{ id: crypto.randomUUID(), layout: 'image', image: image(fileId) }] },
    })
    return t.lessonId
  }
  const file = async (over: Record<string, unknown>) =>
    (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
        ...over,
      })
    ).id as string

  it('shares a draft whose slide carries a verified slide image', async () => {
    const id = await withSlide(await file({}))
    expect(await share(c.member, id)).toEqual({ success: true, data: { outcome: 'shared' } })
  })

  it('refuses a slide that names a pending file, and names the rule', async () => {
    const id = await withSlide(await file({ status: 'pending', verified_at: null }))
    expect(await share(c.member, id)).toEqual({
      success: true,
      data: { outcome: 'unmet', rules: ['slide_image'], unmet: expect.any(Array) },
    })
    expect(await stored('lessons', { id })).toMatchObject({ status: 'draft' })
  })
})

describe('a shared lesson is hidden (E11-REQ-43)', () => {
  it("is in the author's My lessons only, and in no list of another member", async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await share(c.member, t.lessonId)
    const mine = await listMyLessons(c.member.client, c.member.id)
    expect(mine.success && mine.data.find((l) => l.id === t.lessonId)).toMatchObject({ state: 'waiting' })
    for (const who of [c.member, c.other, c.admin]) {
      const list = await readCourses(who.client, { lessonIds: [t.lessonId] }, {})
      expect(list.success && list.data.otherLessons.map((l) => l.id)).not.toContain(t.lessonId)
      const theirs = await listMyLessons(who.client, who.id)
      if (who !== c.member) expect(theirs.success && theirs.data.map((l) => l.id)).not.toContain(t.lessonId)
    }
  })
})

describe('copyLesson (E11-REQ-46)', () => {
  it('copies a shared lesson into a new draft that the author edits and shares again', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await share(c.member, t.lessonId)
    const copy = await copyLesson(c.member.client, c.member.id, t.lessonId)
    if (!copy.success) throw new Error('copy expected')
    expect(await stored('lessons', { id: copy.data.id })).toMatchObject({ status: 'draft', created_by: c.member.id })
    expect(await share(c.member, copy.data.id)).toEqual({ success: true, data: { outcome: 'shared' } })
    expect(copy.data.id).not.toBe(t.lessonId)
  })

  it("keeps each slide's image, with the same file", async () => {
    const t = await lessonTree({ authorId: c.member.id })
    const fileId = (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
      })
    ).id as string
    const slide = { id: crypto.randomUUID(), layout: 'image', caption: 'Hi', image: { file_id: fileId, alt: 'A door' } }
    await insert('lesson_activities', {
      lesson_id: t.lessonId,
      kind: 'slides',
      position: 3,
      content: { slides: [slide] },
    })
    expect(await share(c.member, t.lessonId)).toMatchObject({ success: true })
    const copy = await copyLesson(c.member.client, c.member.id, t.lessonId)
    if (!copy.success) throw new Error('copy expected')
    const rows =
      (await service.from('lesson_activities').select('content').eq('lesson_id', copy.data.id).eq('kind', 'slides'))
        .data ?? []
    const [copied] = (rows[0]!.content as { slides: { id: string; image: unknown; caption: string }[] }).slides
    expect(copied).toMatchObject({ caption: 'Hi', image: { file_id: fileId, alt: 'A door' } })
    expect(copied!.id).not.toBe(slide.id)
  })

  it('refuses another member and a suspended one', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await copyLesson(c.other.client, c.other.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await copyLesson(c.suspended.client, c.suspended.id, t.lessonId)).toEqual({
      success: false,
      error: 'forbidden',
    })
  })
})

describe('removeSharedLesson (E11-REQ-47)', () => {
  it("removes the author's shared lesson, which no member then reads", async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await removeSharedLesson(c.member.client, c.member.id, t.lessonId)).toEqual({ success: true, data: null })
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ is_deleted: true, deleted_by: c.member.id })
    expect((await c.other.client.from('lessons').select('id').eq('id', t.lessonId)).data).toEqual([])
    expect(await removeSharedLesson(c.member.client, c.member.id, t.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
  })

  it('refuses another member, an admin through this path, a draft and a published lesson', async () => {
    const shared = await lessonTree({ authorId: c.member.id, shared: true })
    expect(await removeSharedLesson(c.other.client, c.other.id, shared.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await removeSharedLesson(c.admin.client, c.admin.id, shared.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    const draft = await lessonTree({ authorId: c.member.id })
    expect(await removeSharedLesson(c.member.client, c.member.id, draft.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    const published = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    expect(await removeSharedLesson(c.member.client, c.member.id, published.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await stored('lessons', { id: shared.lessonId })).toMatchObject({ is_deleted: false })
  })
})

describe('optional activities', () => {
  it('refuses a lesson with no required step', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await service.from('lesson_activities').update({ is_optional: true }).eq('lesson_id', t.lessonId)
    const version = (await stored('lessons', { id: t.lessonId }))!.version
    const r = await c.member.client.rpc('share_lesson', { p_lesson: t.lessonId, p_version: version })
    expect(r.error?.code).toBe('ON024')
  })

  it('keeps the flag in a copy', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await service.from('lesson_activities').update({ is_optional: true }).eq('id', t.videoId)
    await share(c.member, t.lessonId)
    const copy = await copyLesson(c.member.client, c.member.id, t.lessonId)
    if (!copy.success) throw new Error('copy expected')
    const { data } = await service
      .from('lesson_activities')
      .select('kind, is_optional')
      .eq('lesson_id', copy.data.id)
      .order('position')
    expect(data).toEqual([
      { kind: 'video', is_optional: true },
      { kind: 'quiz', is_optional: false },
    ])
  })
})
