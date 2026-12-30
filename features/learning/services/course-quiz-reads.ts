import type { SupabaseClient } from '@supabase/supabase-js'
import { getCourseMap } from '@/features/learning/services/course-reads'
import { drawQuestions } from '@/features/learning/services/draw-questions'
import { toQuestion, type LessonQuestion } from '@/features/learning/services/lesson-reads'
import { replayPositionOf } from '@/features/learning/services/replay-position'
import { questionsShown } from '@/server/lessons/lesson-content'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'
import { readByIds } from '@/server/supabase/read-all'

export type CourseQuizQuestion = LessonQuestion & { activityId: string; lessonId: string; replayPosition: number }
export type CourseQuizView = { title: string; questions: CourseQuizQuestion[] }

// Every Quiz of every lesson of a finished course, each asking its own number of questions. `draw` alone decides which,
// so nothing is stored and a reload repeats them.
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
    readByIds(lessonIds, (ids, from, to) =>
      client
        .from('lesson_activities')
        .select('id, lesson_id, kind, position, content')
        .in('lesson_id', ids)
        .order('position')
        .order('id')
        .range(from, to),
    ),
    readByIds(lessonIds, (ids, from, to) =>
      client
        .from('quiz_questions')
        .select('id, activity_id, lesson_id, position, content')
        .in('lesson_id', ids)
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

  const picked = lessonIds.flatMap((lessonId) => {
    const steps = activities.rows!.filter((a) => a.lesson_id === lessonId)
    return steps
      .filter((a) => a.kind === 'quiz')
      .flatMap((a) => {
        const replayPosition = replayPositionOf(steps, a.position)
        const pool = questions.rows!.filter((q) => q.activity_id === a.id).flatMap(toQuestion)
        return drawQuestions(pool, questionsShown(a.content), draw).map((q) => ({
          ...q,
          activityId: a.id,
          lessonId,
          replayPosition,
        }))
      })
  })
  if (picked.length === 0) return fail('not_found')
  return ok({ title: course.title, questions: picked })
}
