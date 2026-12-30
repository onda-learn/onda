import { beforeAll, describe, expect, it, vi } from 'vitest'
import { getLessonView, getReviewQuestion, listLessons, listReview } from '@/features/learning/services/lesson-reads'
import { listLessonsPage } from '@/features/learning/services/list-pages'
import { completeActivity, scoreAnswer } from '@/server/privileged/learning-records'
import { seed } from '@/supabase/seed'
import {
  callers,
  draftLesson,
  insert,
  lessonTree,
  newCaller,
  service,
  update,
  videoContent,
  type Callers,
} from '@/tests/support/onda-db'

// The Lessons tab reads no cover. The real module is server-only.
vi.mock('@/server/privileged/course-covers-server', () => ({
  coverUrlsOfCourses: async () => ({ success: false, error: 'unavailable' }),
}))

let c: Callers
beforeAll(async () => {
  await seed()
  c = await callers()
})

const titles = (items: { title: string }[]) => items.map((i) => i.title)

async function idOf(title: string) {
  return (await service.from('lessons').select('id').eq('title', title).single()).data!.id as string
}

describe('listLessons (E01-REQ-01.1, 01.2)', () => {
  it('lists the seeded course, its lectures and lessons in order, then the loose lessons', async () => {
    const r = await listLessons(c.member.client, c.member.id)
    expect(r.success).toBe(true)
    if (!r.success) return
    const course = r.data.courses.find((x) => x.title === 'Asking better questions')!
    expect(titles(course.lectures)).toEqual(['Open questions', 'Follow-up questions'])
    expect(titles(course.lectures[0]!.lessons)).toEqual(['Open and closed questions'])
    expect(course.lectures[0]!.lessons[0]!.activityCount).toBe(4)
    expect(titles(r.data.otherLessons)).toContain('Questions that open a one-on-one')
  })

  it('hides a draft lesson from a member', async () => {
    const r = await listLessons(c.member.client, c.member.id)
    const all = r.success
      ? [...r.data.otherLessons, ...r.data.courses.flatMap((x) => x.lectures.flatMap((l) => l.lessons))]
      : []
    expect(titles(all)).not.toContain('Listen before you ask (draft)')
  })

  it('lists no shared lesson, loose or placed in a course, to anyone (E11-REQ-15)', async () => {
    const title = `Shared ${crypto.randomUUID()}`
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    await update('lessons', { id: t.lessonId }, { title })
    const courseId = (await insert('courses', { title: 'Shared holder', status: 'published', audience: 'everyone' }))
      .id as string
    const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
    await insert('lecture_lessons', { lecture_id: lectureId, course_id: courseId, lesson_id: t.lessonId, position: 1 })
    for (const who of [c.member, c.other, c.admin]) {
      const r = await listLessons(who.client, who.id)
      expect(r.success && JSON.stringify(r.data)).not.toContain(title)
    }
  })
})

describe('listLessonsPage', () => {
  it('names the course of a lesson when there are more than 1,000 lectures', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    const title = `Long ${crypto.randomUUID()}`
    const courseId = (await insert('courses', { title, status: 'published', audience: 'everyone' })).id as string
    // The holder has the last id and is written last, so a read of one request leaves it out.
    const last = `ffffffff-ffff-4fff-bfff-${crypto.randomUUID().slice(-12)}`
    const lectures = Array.from({ length: 1_005 }, (_, i) => ({
      id: i === 1_004 ? last : crypto.randomUUID(),
      course_id: courseId,
      title: 'Lecture',
      position: i + 1,
    }))
    expect((await service.from('lectures').insert(lectures)).error).toBeNull()
    await insert('lecture_lessons', { lecture_id: last, course_id: courseId, lesson_id: t.lessonId, position: 1 })
    await update('lessons', { id: t.lessonId }, { title })

    const r = await listLessonsPage(c.member.client, c.member.id, { search: title, after: null })
    if (!r.success) throw new Error(r.error)
    expect(r.data.items.find((l) => l.id === t.lessonId)!.courses.map((x) => x.title)).toEqual([title])
  })
})

describe('getLessonView', () => {
  it('shows a draft to no member, an admin included, unless they wrote it (E01-REQ-22.1)', async () => {
    const id = await idOf('Listen before you ask (draft)')
    expect(await getLessonView(c.admin.client, c.admin.id, id)).toEqual({ success: false, error: 'not_found' })
    expect(await getLessonView(c.member.client, c.member.id, id)).toEqual({ success: false, error: 'not_found' })
  })

  it('shows an author their own draft as a preview, and an admin who is not the author nothing', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await getLessonView(c.member.client, c.member.id, t.lessonId)).toMatchObject({
      success: true,
      data: { preview: true },
    })
    const mine = await lessonTree({ authorId: c.admin.id })
    expect(await getLessonView(c.admin.client, c.admin.id, mine.lessonId)).toMatchObject({
      success: true,
      data: { preview: true },
    })
    expect(await getLessonView(c.admin.client, c.admin.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
  })

  it('opens a shared lesson for its author and a member who accepted it, as a lesson to learn, with its mark and its author (E11-REQ-42)', async () => {
    await service.from('members').update({ display_name: 'Lan', avatar: 'turtle' }).eq('id', c.member.id)
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: t.lessonId })).error).toBeNull()
    const stranger = await newCaller()
    expect(await getLessonView(stranger.client, stranger.id, t.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
    for (const who of [c.other, c.member]) {
      const r = await getLessonView(who.client, who.id, t.lessonId)
      expect(r).toMatchObject({
        success: true,
        data: { preview: false, notReviewed: true, author: { displayName: 'Lan', avatar: 'turtle' } },
      })
    }
    expect(await getLessonView(c.suspended.client, c.suspended.id, t.lessonId)).toEqual({
      success: false,
      error: 'forbidden',
    })
  })

  it('keeps showing the author of a published lesson a member wrote, without the mark (E11-REQ-48)', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true, publishedBy: c.admin.id })
    expect(await getLessonView(c.other.client, c.other.id, t.lessonId)).toMatchObject({
      success: true,
      data: { notReviewed: false, author: { displayName: 'Lan' } },
    })
    const seeded = await lessonTree({ publishedBy: c.admin.id })
    expect(await getLessonView(c.other.client, c.other.id, seeded.lessonId)).toMatchObject({
      success: true,
      data: { notReviewed: false, author: null },
    })
  })

  it('refuses a removed shared lesson as not found, to a member who learned it', async () => {
    const t = await lessonTree({ authorId: c.member.id, shared: true })
    expect((await c.other.client.rpc('accept_lesson_share', { p_lesson: t.lessonId })).error).toBeNull()
    expect((await getLessonView(c.other.client, c.other.id, t.lessonId)).success).toBe(true)
    await update('lessons', { id: t.lessonId }, { is_deleted: true })
    expect(await getLessonView(c.other.client, c.other.id, t.lessonId)).toEqual({ success: false, error: 'not_found' })
  })

  it('reads Slides whose content fails the schema as a step with no slides, without failing', async () => {
    const lessonId = await draftLesson({ created_by: c.admin.id })
    await insert('lesson_activities', {
      lesson_id: lessonId,
      kind: 'slides',
      position: 1,
      content: { slides: [{ layout: 'gallery' }] },
    })
    const r = await getLessonView(c.admin.client, c.admin.id, lessonId)
    if (!r.success) throw new Error('lesson expected')
    expect(r.data.activities.map((a) => [a.kind, a.slides.length])).toEqual([['slides', 0]])
  })

  it('returns the activities in order with questions and no key', async () => {
    const id = await idOf('Open and closed questions')
    const r = await getLessonView(c.member.client, c.member.id, id)
    if (!r.success) throw new Error('lesson expected')
    expect(r.data.preview).toBe(false)
    expect(r.data.lectureTitle).toBe('Open questions')
    expect(r.data.activities.map((a) => a.kind)).toEqual(['video', 'quiz', 'video', 'quiz'])
    expect(r.data.activities[1]!.questions).toHaveLength(2)
    expect(JSON.stringify(r.data)).not.toContain('correct_choice_id')
  })

  it('refuses a deleted lesson and a suspended member with no content (E01-REQ-19.1)', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    expect((await getLessonView(c.member.client, c.member.id, t.lessonId)).success).toBe(true)
    expect(await getLessonView(c.suspended.client, c.suspended.id, t.lessonId)).toEqual({
      success: false,
      error: 'forbidden',
    })
    await update('lessons', { id: t.lessonId }, { is_deleted: true })
    expect(await getLessonView(c.member.client, c.member.id, t.lessonId)).toEqual({
      success: false,
      error: 'not_found',
    })
  })
})

describe('a member’s own records (E01-REQ-20.1)', () => {
  it('reads progress and attempts for the owner only', async () => {
    const lessonId = await draftLesson()
    const videoId = (
      await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, content: videoContent })
    ).id as string
    const quizId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2 })).id as string
    const [right, wrong] = [crypto.randomUUID(), crypto.randomUUID()]
    const content = {
      prompt: 'Pick one',
      choices: [
        { id: right, text: 'R' },
        { id: wrong, text: 'W' },
      ],
    }
    const questionId = (
      await insert('quiz_questions', {
        activity_id: quizId,
        lesson_id: lessonId,
        kind: 'single_choice',
        position: 1,
        content,
      })
    ).id as string
    await insert('quiz_question_keys', {
      question_id: questionId,
      lesson_id: lessonId,
      key: { correct_choice_id: right, explanations: { [right]: 'yes', [wrong]: 'no' } },
    })
    await update(
      'lessons',
      { id: lessonId },
      { status: 'published', published_at: new Date().toISOString(), published_by: c.admin.id },
    )

    const deps = { member: c.member.client, service }
    await completeActivity(deps, c.member.id, { activityId: videoId })
    await scoreAnswer(deps, c.member.id, { attemptId: crypto.randomUUID(), questionId, choiceId: wrong })

    const own = await getLessonView(c.member.client, c.member.id, lessonId)
    expect(own).toMatchObject({
      success: true,
      data: { completed: [videoId, quizId].sort(), attemptedQuestionIds: [questionId] },
    })
    for (const who of [c.other, c.admin]) {
      // Asking for the owner's records with another session returns none of them.
      expect(await getLessonView(who.client, c.member.id, lessonId)).toEqual({ success: false, error: 'forbidden' })
      expect(await listReview(who.client, c.member.id)).toEqual({ success: false, error: 'forbidden' })
      // Their own view of the same lesson holds nothing of the member's.
      expect(await getLessonView(who.client, who.id, lessonId)).toMatchObject({
        success: true,
        data: { completed: [], attemptedQuestionIds: [] },
      })
      expect(await listReview(who.client, who.id)).toMatchObject({ success: true })
      const rows = await who.client.from('question_attempts').select('id').eq('member_id', c.member.id)
      const progress = await who.client.from('activity_progress').select('id').eq('member_id', c.member.id)
      expect([rows.data, progress.data]).toEqual([[], []])
    }
    const review = await listReview(c.member.client, c.member.id)
    expect(
      review.success && review.data.some((l) => l.lessonId === lessonId && l.questions[0]?.id === questionId),
    ).toBe(true)

    const q = await getReviewQuestion(c.member.client, c.member.id, questionId)
    expect(q).toMatchObject({ success: true, data: { lessonId, earlierChoiceId: wrong } })
    // Someone who never answered it gets the lesson to open, and no earlier answer.
    expect(await getReviewQuestion(c.other.client, c.other.id, questionId)).toMatchObject({
      success: true,
      data: { lessonId, earlierChoiceId: null },
    })
    expect(await getReviewQuestion(c.member.client, c.member.id, crypto.randomUUID())).toEqual({
      success: false,
      error: 'not_found',
    })
  })
})

describe('a lesson after an update', () => {
  it('counts only the steps in use, and tells a finished member until they work with the new version', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    const reader = await newCaller()
    const done = (activity_id: string, edition: number) =>
      insert('activity_progress', { member_id: reader.id, activity_id, lesson_id: t.lessonId, edition })
    const view = async () => {
      const r = await getLessonView(reader.client, reader.id, t.lessonId)
      if (!r.success) throw new Error(r.error)
      return r.data
    }
    const listed = async () => {
      const r = await listLessons(reader.client, reader.id)
      if (!r.success) throw new Error(r.error)
      return r.data.otherLessons.find((l) => l.id === t.lessonId)
    }
    await done(t.videoId, 1)
    // The update replaces the Quiz step: the member's row for the old one stays.
    await done(t.quizId, 1)
    await update('lesson_activities', { id: t.quizId }, { retired_at: new Date().toISOString() })
    const added = (await insert('lesson_activities', { lesson_id: t.lessonId, kind: 'quiz', position: 2, content: {} }))
      .id as string
    await update('lessons', { id: t.lessonId }, { edition: 2 })

    expect(await view()).toMatchObject({ completed: [t.videoId], updatedSince: false, isAuthor: false })
    expect(await listed()).toMatchObject({ activityCount: 2, completed: 1 })

    await done(added, 1)
    expect((await view()).updatedSince).toBe(true)
    await update('activity_progress', { member_id: reader.id, activity_id: added }, { edition: 2 })
    expect((await view()).updatedSince).toBe(false)
  })
})
