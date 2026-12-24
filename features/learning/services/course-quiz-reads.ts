import type { SupabaseClient } from '@supabase/supabase-js'
import { getCourseMap } from '@/features/learning/services/course-reads'
import { drawQuizzes } from '@/features/learning/services/draw-quizzes'
import { toQuestion, type LessonQuestion } from '@/features/learning/services/lesson-reads'
import { replayPositionOf } from '@/features/learning/services/replay-position'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'
import { readAll } from '@/server/supabase/read-all'

export type CourseQuizQuestion = LessonQuestion & { activityId: string; lessonId: string; replayPosition: number }
export type CourseQuizView = { title: string; questions: CourseQuizQuestion[] }

// One Quiz of each lesson of a finished course. `draw` alone decides which, so nothing is stored and a reload repeats it.
export async function getCourseQuiz(
  client: SupabaseClient<Database>,
  memberId: string,
  courseId: string,
  draw: string,
): Promise<Result<CourseQuizView>> {
  const view = await getCourseMap(client, memberId, courseId)
  if (!view.success) return view
  const { course, map } = view.data
  if (!course.hasFinalQuiz || !map.complete) return fail('not_found')

  const lessonIds = map.lectures.flatMap((l) => l.stops.map((s) => s.lessonId))
  const [activities, questions] = await Promise.all([
    readAll((from, to) =>
      client
        .from('lesson_activities')
        .select('id, lesson_id, kind, position')
        .in('lesson_id', lessonIds)
        .order('position')
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) =>
      client
        .from('quiz_questions')
        .select('id, activity_id, lesson_id, position, content')
        .in('lesson_id', lessonIds)
        .order('position')
        .order('id')
        .range(from, to),
    ),
  ])
  const error = activities.error ?? questions.error
  if (error) {
    console.error(`course-quiz-reads: ${error.code ?? 'error'}: ${error.message}`)
    return fail('unavailable')
  }

  const lessons = lessonIds.map((id) => {
    const steps = activities.rows!.filter((a) => a.lesson_id === id)
    const quizzes = steps
      .filter((a) => a.kind === 'quiz')
      .map((a) => {
        const replayPosition = replayPositionOf(steps, a.position)
        return questions
          .rows!.filter((q) => q.activity_id === a.id)
          .flatMap(toQuestion)
          .map((q) => ({ ...q, activityId: a.id, lessonId: id, replayPosition }))
      })
      .filter((quiz) => quiz.length > 0)
    return { id, quizzes }
  })
  const picked = drawQuizzes(lessons, draw).flat()
  if (picked.length === 0) return fail('not_found')
  return ok({ title: course.title, questions: picked })
}
