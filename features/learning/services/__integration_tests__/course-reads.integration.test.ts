import { beforeAll, describe, expect, it } from 'vitest'
import { getCourseMap } from '@/features/learning/services/course-reads'
import { courseOfLesson, lessonContext } from '@/features/learning/services/learner-courses'
import { callers, insert, lessonTree, update, type Callers } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

type Opts = { status?: 'draft' | 'published'; theme?: string }

// One published course open to everyone: lecture 1 holds a published lesson, a draft one and a shared one (E11-REQ-15), lecture 2 holds a draft one only,
// lecture 3 holds a second published lesson.
async function course({ status = 'published', theme }: Opts = {}) {
  const published = await lessonTree({ publishedBy: c.admin.id })
  const second = await lessonTree({ publishedBy: c.admin.id })
  const draft = await lessonTree()
  const shared = await lessonTree({ authorId: c.member.id, shared: true })
  const courseId = (
    await insert('courses', { title: 'Map course', status, audience: 'everyone', ...(theme ? { theme } : {}) })
  ).id as string
  const lecture = async (position: number, ...lessonIds: string[]) => {
    const lectureId = (await insert('lectures', { course_id: courseId, title: `Lecture ${position}`, position }))
      .id as string
    for (const [i, lessonId] of lessonIds.entries())
      await insert('lecture_lessons', {
        lecture_id: lectureId,
        course_id: courseId,
        lesson_id: lessonId,
        position: i + 1,
      })
  }
  await lecture(1, published.lessonId, draft.lessonId, shared.lessonId)
  await lecture(2, (await lessonTree()).lessonId)
  await lecture(3, second.lessonId)
  return { courseId, published, second }
}

const complete = async (memberId: string, t: { lessonId: string; videoId: string; quizId: string }) => {
  for (const activityId of [t.videoId, t.quizId])
    await insert('activity_progress', { member_id: memberId, activity_id: activityId, lesson_id: t.lessonId })
}

describe('getCourseMap (E05-REQ-01.2, 05.3)', () => {
  it('shows a member the published lessons in order and hides a draft lesson, a shared lesson and an empty lecture', async () => {
    const { courseId, published, second } = await course()
    const r = await getCourseMap(c.member.client, c.member.id, courseId)
    if (!r.success) throw new Error('map expected')
    expect(r.data.course).toMatchObject({ id: courseId, title: 'Map course', theme: 'space', hasFinalQuiz: true })
    expect(r.data.map.lectures.map((l) => l.title)).toEqual(['Lecture 1', 'Lecture 3'])
    expect(r.data.map.lectures.flatMap((l) => l.stops.map((s) => s.lessonId))).toEqual([
      published.lessonId,
      second.lessonId,
    ])
    expect(r.data.map).toMatchObject({ total: 2, done: 0, complete: false })
  })

  it('returns the theme of the course', async () => {
    const { courseId } = await course({ theme: 'islands' })
    const r = await getCourseMap(c.member.client, c.member.id, courseId)
    expect(r.success && r.data.course.theme).toBe('islands')
  })

  it('returns not found for a draft course, to a member and to an admin', async () => {
    const { courseId } = await course({ status: 'draft' })
    expect(await getCourseMap(c.member.client, c.member.id, courseId)).toEqual({ success: false, error: 'not_found' })
    expect(await getCourseMap(c.admin.client, c.admin.id, courseId)).toEqual({ success: false, error: 'not_found' })
  })

  it('returns not found for a deleted course, an unknown id and a malformed id', async () => {
    const { courseId } = await course()
    await update('courses', { id: courseId }, { is_deleted: true })
    expect(await getCourseMap(c.member.client, c.member.id, courseId)).toEqual({ success: false, error: 'not_found' })
    expect(await getCourseMap(c.member.client, c.member.id, crypto.randomUUID())).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await getCourseMap(c.member.client, c.member.id, 'nope')).toEqual({ success: false, error: 'not_found' })
  })

  it('shows nothing to a suspended member', async () => {
    const { courseId } = await course()
    expect(await getCourseMap(c.suspended.client, c.suspended.id, courseId)).toEqual({
      success: false,
      error: 'forbidden',
    })
  })
})

describe('course progress (E05-REQ-02.1, 01.3)', () => {
  it('moves the marker after a completed lesson and counts it on the list, for this member only', async () => {
    const { courseId, published, second } = await course()
    const before = await getCourseMap(c.member.client, c.member.id, courseId)
    expect(before.success && before.data.map.current?.lessonId).toBe(published.lessonId)

    await complete(c.member.id, published)
    const after = await getCourseMap(c.member.client, c.member.id, courseId)
    if (!after.success) throw new Error('map expected')
    expect(after.data.map).toMatchObject({ done: 1, current: { lessonId: second.lessonId, number: 2 } })
    expect(after.data.map.lectures.map((l) => l.state)).toEqual(['completed', 'current'])

    const other = await getCourseMap(c.other.client, c.other.id, courseId)
    expect(other.success && other.data.map.done).toBe(0)

    const list = await lessonContext(c.member.client, c.member.id, published.lessonId)
    expect(list.success && list.data.courses.find((x) => x.id === courseId)).toMatchObject({
      done: 1,
      total: 2,
      href: `/courses/${courseId}`,
    })
  })

  it('does not count a lesson with only some activities done', async () => {
    const { courseId, published } = await course()
    await insert('activity_progress', {
      member_id: c.member.id,
      activity_id: published.videoId,
      lesson_id: published.lessonId,
    })
    const r = await getCourseMap(c.member.client, c.member.id, courseId)
    expect(r.success && r.data.map.done).toBe(0)
  })
})

it('counts a lesson done with its optional step open, on the map and the list', async () => {
  const who = (await callers()).member
  const { courseId, published } = await course()
  await update('lesson_activities', { id: published.quizId }, { is_optional: true })
  await insert('activity_progress', {
    member_id: who.id,
    activity_id: published.videoId,
    lesson_id: published.lessonId,
  })
  const r = await getCourseMap(who.client, who.id, courseId)
  expect(r.success && r.data.map.done).toBe(1)
  const list = await lessonContext(who.client, who.id, published.lessonId)
  expect(list.success && list.data.courses.find((x) => x.id === courseId)).toMatchObject({ done: 1, total: 2 })
})

it('gives a lesson page the course that holds the lesson, and none for a lesson in no course or in a draft one', async () => {
  const { courseId, published } = await course()
  expect(await courseOfLesson(c.member.client, published.lessonId)).toBe(courseId)
  const draft = await course({ status: 'draft' })
  expect(await courseOfLesson(c.admin.client, draft.published.lessonId)).toBeNull()
  const alone = await lessonTree({ publishedBy: c.admin.id })
  expect(await courseOfLesson(c.member.client, alone.lessonId)).toBeNull()
})
