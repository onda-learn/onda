import { beforeAll, describe, expect, it } from 'vitest'
import { getCourseQuiz } from '@/features/learning/services/course-quiz-reads'
import { callers, insert, lessonTree, publish, questionContent, type Callers } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

type Opts = {
  status?: 'draft' | 'published'
  audience?: 'everyone' | 'invited'
  has_final_quiz?: boolean
  shown?: number
}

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
// `shown` is the number of questions the two-question Quiz asks.
async function finishedCourse({ status = 'published', audience = 'everyone', shown, ...opts }: Opts = {}) {
  const first = await lessonTree()
  const content = shown ? { questions_shown: shown } : {}
  const extraQuizId = (
    await insert('lesson_activities', { lesson_id: first.lessonId, kind: 'quiz', position: 3, content })
  ).id as string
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

  return { courseId, first, second, extraQuizId, pool: [early, late] }
}

const read = (courseId: string, draw: string = crypto.randomUUID()) =>
  getCourseQuiz(c.member.client, c.member.id, courseId, draw)
const notFound = { success: false, error: 'not_found' }

describe('getCourseQuiz', () => {
  const questionsOf = async (courseId: string, draw?: string) => {
    const r = await read(courseId, draw)
    if (!r.success) throw new Error('quiz expected')
    return r.data
  }

  it('asks one question of every Quiz, lessons in course order and quizzes by position', async () => {
    const { courseId, first, second, extraQuizId, pool } = await finishedCourse()
    const seen = new Set<string>()
    for (let i = 0; i < 40 && seen.size < 2; i++) {
      const data = await questionsOf(courseId, `draw-${i}`)
      expect(data.title).toBe('Quiz course')
      expect(data.questions.map((q) => q.activityId)).toEqual([first.quizId, extraQuizId, second.quizId])
      expect(data.questions[0]).toMatchObject({ id: first.questionId, lessonId: first.lessonId, replayPosition: 1 })
      expect(pool).toContain(data.questions[1]!.id)
      expect(data.questions[2]).toMatchObject({
        id: second.questionId,
        lessonId: second.lessonId,
        replayPosition: 1,
      })
      expect(JSON.stringify(data)).not.toMatch(/correct_choice_id|explanations/)
      seen.add(data.questions[1]!.id)
    }
    expect([...seen].sort()).toEqual([...pool].sort())
  })

  it.each([2, 20])('asks every question of a Quiz that shows %i of its two', async (shown) => {
    const { courseId, first, second, pool } = await finishedCourse({ shown })
    const ids = (await questionsOf(courseId)).questions.map((q) => q.id)
    expect(ids[0]).toBe(first.questionId)
    expect(ids.slice(1, -1).sort()).toEqual([...pool].sort())
    expect(ids.at(-1)).toBe(second.questionId)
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
