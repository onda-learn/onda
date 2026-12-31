import { beforeAll, expect, it } from 'vitest'
import { finishStep } from '@/features/learning/services/finish-step'
import { lessonContext } from '@/features/learning/services/learner-courses'
import { openLesson } from '@/features/learning/services/open-lesson'
import { insert, lessonTree, newCaller, update, type Caller, type Tree } from '@/tests/support/onda-db'

let admin: Caller
beforeAll(async () => {
  admin = await newCaller({ is_admin: true })
})

const complete = async (who: Caller, t: Tree) => {
  for (const activityId of [t.videoId, t.quizId])
    await insert('activity_progress', { member_id: who.id, activity_id: activityId, lesson_id: t.lessonId })
}
const stepAfter = async (who: Caller, lessonId: string) => {
  const context = await lessonContext(who.client, who.id, lessonId)
  if (!context.success) throw new Error(context.error)
  return finishStep(context.data, lessonId, { rewards: { daily: 1, lesson: 3, bonus: null }, finished: [lessonId] })
}

it('offers the quiz of a finished course only while its owner has it on', async () => {
  const who = await newCaller()
  const tree = await lessonTree({ publishedBy: admin.id })
  const title = `Finish ${crypto.randomUUID()}`
  const courseId = (await insert('courses', { title, status: 'published', audience: 'everyone' })).id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  await insert('lecture_lessons', { lecture_id: lectureId, course_id: courseId, lesson_id: tree.lessonId, position: 1 })
  await complete(who, tree)

  expect(await stepAfter(who, tree.lessonId)).toMatchObject({
    next: { kind: 'quiz', href: `/courses/${courseId}/quiz` },
    finishedCourse: title,
  })
  await update('courses', { id: courseId }, { has_final_quiz: false })
  const off = await stepAfter(who, tree.lessonId)
  expect(off.finishedCourse).toBe(title)
  expect(off.next.kind).not.toBe('quiz')
})

it('shows no course and no "next lesson" claim after a lesson opened by its share link', async () => {
  const [who, author] = [await newCaller(), await newCaller()]
  // One published lesson, so there is something to suggest.
  await lessonTree({ publishedBy: admin.id })
  const shared = await lessonTree({ authorId: author.id, shared: true })
  expect((await openLesson(who.client, who.id, shared.lessonId)).success).toBe(true)
  await complete(who, shared)

  const step = await stepAfter(who, shared.lessonId)
  expect(step.course).toBeNull()
  expect(step.next).toMatchObject({ kind: 'lesson', place: 'elsewhere' })
})
