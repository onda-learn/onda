import { beforeAll, describe, expect, it } from 'vitest'
import { getCourseQuiz } from '@/features/learning/services/course-quiz-reads'
import { callers, insert, lessonTree, publish, questionContent, type Callers } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

type Opts = { status?: 'draft' | 'published'; audience?: 'everyone' | 'invited'; has_final_quiz?: boolean }

const question = async (lessonId: string, activityId: string, position: number) =>
  (
    await insert('quiz_questions', {
      activity_id: activityId,
      lesson_id: lessonId,
      kind: 'single_choice',
      position,
      content: questionContent(),
    })
  ).id as string

// Lesson `first` has two quizzes (one question, then two), lesson `second` has one. The member has finished both.
async function finishedCourse({ status = 'published', audience = 'everyone', ...opts }: Opts = {}) {
  const first = await lessonTree()
  const extraQuizId = (await insert('lesson_activities', { lesson_id: first.lessonId, kind: 'quiz', position: 3 }))
    .id as string
  // Inserted out of order, so the read has to sort by position.
  const late = await question(first.lessonId, extraQuizId, 2)
  const early = await question(first.lessonId, extraQuizId, 1)
  await publish(first.lessonId, c.admin.id)
  const second = await lessonTree({ publishedBy: c.admin.id })

  const courseId = (await insert('courses', { title: 'Quiz course', status, audience, ...opts })).id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  for (const [i, lessonId] of [first.lessonId, second.lessonId].entries())
    await insert('lecture_lessons', {
      lecture_id: lectureId,
      course_id: courseId,
      lesson_id: lessonId,
      position: i + 1,
    })

  for (const [lessonId, ...activityIds] of [
    [first.lessonId, first.videoId, first.quizId, extraQuizId],
    [second.lessonId, second.videoId, second.quizId],
  ])
    for (const activityId of activityIds)
      await insert('activity_progress', { member_id: c.member.id, activity_id: activityId, lesson_id: lessonId })

  const quizzes: Record<string, string[]> = { [first.quizId]: [first.questionId], [extraQuizId]: [early, late] }
  return { courseId, first, second, quizzes }
}

const read = (courseId: string, draw: string = crypto.randomUUID()) =>
  getCourseQuiz(c.member.client, c.member.id, courseId, draw)
const notFound = { success: false, error: 'not_found' }

describe('getCourseQuiz', () => {
  it('returns one whole quiz per lesson, lessons in course order and questions in the author order', async () => {
    const { courseId, first, second, quizzes } = await finishedCourse()
    const seen = new Set<string>()
    for (let i = 0; i < 20 && seen.size < 2; i++) {
      const r = await read(courseId, `draw-${i}`)
      if (!r.success) throw new Error('quiz expected')
      expect(r.data.title).toBe('Quiz course')
      const quizId = r.data.questions[0]!.activityId
      seen.add(quizId)
      expect(r.data.questions.map((q) => q.id)).toEqual([...quizzes[quizId]!, second.questionId])
      expect(r.data.questions.at(-1)).toMatchObject({
        activityId: second.quizId,
        lessonId: second.lessonId,
        replayPosition: 1,
      })
      expect(r.data.questions[0]).toMatchObject({ lessonId: first.lessonId, replayPosition: 1 })
      expect(JSON.stringify(r.data)).not.toMatch(/correct_choice_id|explanations/)
    }
    expect([...seen].sort()).toEqual(Object.keys(quizzes).sort())
  })

  it('returns not found until the member has finished the course', async () => {
    const { courseId } = await finishedCourse()
    expect(await getCourseQuiz(c.other.client, c.other.id, courseId, crypto.randomUUID())).toEqual(notFound)
  })

  it.each([
    ['the setting is off', { has_final_quiz: false }],
    ['the course is a draft', { status: 'draft' }],
    ['the course is invited only and the member is not in it', { audience: 'invited' }],
  ] as const)('returns not found when %s', async (_, opts) => {
    const { courseId } = await finishedCourse(opts)
    expect(await read(courseId)).toEqual(notFound)
  })
})
