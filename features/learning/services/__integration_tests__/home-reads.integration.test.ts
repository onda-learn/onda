import { describe, expect, it, vi } from 'vitest'
import { getHome } from '@/features/learning/services/home-reads'
import { listCoursesPage } from '@/features/learning/services/list-pages'
import { draftLesson, insert, lessonTree, newCaller, publish, service } from '@/tests/support/onda-db'

// Covers are signed by the server-only service client. This test reads no cover.
vi.mock('@/server/privileged/course-covers-server', () => ({
  coverUrlsOfCourses: async () => ({ success: false, error: 'unavailable' }),
}))

// A published course, open to everyone, whose one lesson holds `activities` quiz activities.
async function course(title: string, activities: number, adminId: string) {
  const lessonId = await draftLesson()
  const rows = Array.from({ length: activities }, (_, i) => ({ lesson_id: lessonId, kind: 'quiz', position: i + 1 }))
  const { data, error } = await service.from('lesson_activities').insert(rows).select('id')
  if (error) throw new Error(error.message)
  await publish(lessonId, adminId)
  const courseId = (await insert('courses', { title, status: 'published', audience: 'everyone' })).id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  await insert('lecture_lessons', { lecture_id: lectureId, course_id: courseId, lesson_id: lessonId, position: 1 })
  return { courseId, lessonId, activityIds: data!.map((a) => a.id as string) }
}

describe('getHome with a long learning history', () => {
  it('puts the course of the newest progress first when the member has more than 1,000 progress rows', async () => {
    const who = await newCaller()
    const admin = await newCaller({ is_admin: true })
    const old = await course('Old course', 1_005, admin.id)
    const fresh = await course('Fresh course', 2, admin.id)
    const progress = (c: { lessonId: string }, ids: string[]) =>
      ids.map((activity_id) => ({ member_id: who.id, activity_id, lesson_id: c.lessonId }))
    // 1,004 of 1,005 done: the old course stays unfinished. The fresh course is learned last.
    expect(
      (await service.from('activity_progress').insert(progress(old, old.activityIds.slice(0, 1_004)))).error,
    ).toBeNull()
    expect(
      (await service.from('activity_progress').insert(progress(fresh, fresh.activityIds.slice(0, 1)))).error,
    ).toBeNull()

    const home = await getHome(who.client, who.id)
    expect(home.success && home.data.courses.map((c) => c.title)).toEqual(['Fresh course', 'Old course'])
  })
})

it('moves a featured course to My courses on the first activity for this learner alone', async () => {
  const admin = await newCaller({ is_admin: true })
  const learner = await newCaller()
  const other = await newCaller()
  const token = crypto.randomUUID()
  const pick = await course(`Featured ${token}`, 2, admin.id)
  const ordinary = await course(`Ordinary ${token}`, 1, admin.id)
  const mark = await admin.client.from('courses').update({ is_featured: true }).eq('id', pick.courseId)
  expect(mark.error).toBeNull()

  const featured = async (who: typeof learner) => {
    const home = await getHome(who.client, who.id)
    return home.success && home.data.featured.some((c) => c.id === pick.courseId)
  }
  const order = async () => {
    const list = await listCoursesPage(learner.client, learner.id, { search: token, after: null })
    return list.success && list.data.items.map((c) => c.id)
  }
  expect(await featured(learner)).toBe(true)
  expect(await order()).toEqual([pick.courseId, ordinary.courseId])
  await insert('activity_progress', {
    member_id: learner.id,
    lesson_id: pick.lessonId,
    activity_id: pick.activityIds[0],
  })
  const home = await getHome(learner.client, learner.id)
  expect(home.success && home.data.courses[0]).toMatchObject({ id: pick.courseId, done: 0 })
  expect(await featured(learner)).toBe(false)
  expect(await featured(other)).toBe(true)
  expect(await order()).toEqual([ordinary.courseId, pick.courseId])
  const clear = await admin.client.from('courses').update({ is_featured: false }).eq('id', pick.courseId)
  expect(clear.error).toBeNull()
  expect(await featured(other)).toBe(false)
})

it('offers the lesson of a learner whose only work is an answer', async () => {
  const admin = await newCaller({ is_admin: true })
  const learner = await newCaller()
  const t = await lessonTree({ publishedBy: admin.id })
  await insert('question_attempts', {
    id: crypto.randomUUID(),
    member_id: learner.id,
    lesson_id: t.lessonId,
    question_id: t.questionId,
    response: { choice_id: 'a' },
    is_correct: false,
  })
  const home = await getHome(learner.client, learner.id)
  expect(home.success && home.data.target?.id).toBe(t.lessonId)
})
