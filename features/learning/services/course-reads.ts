import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { buildCourseMap, countCompleted, type CourseMap } from '@/features/learning/services/build-course-map'
import { toTheme, type Theme } from '@/features/learning/theme'
import { requireActiveMember } from '@/server/auth/active-member'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

export type CourseMapView = {
  course: { id: string; title: string; description: string | null; theme: Theme; hasFinalQuiz: boolean }
  map: CourseMap
}

// Every read goes through the member client, so RLS decides what a member sees.
// An admin reads a draft course through RLS, so the status is checked here (E05-REQ-05.3).
export async function getCourseMap(
  client: SupabaseClient<Database>,
  memberId: string,
  courseId: string,
): Promise<Result<CourseMapView>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  if (!z.uuid().safeParse(courseId).success) return fail('not_found')

  const course = await client
    .from('courses')
    .select('id, title, description, theme, has_final_quiz')
    .eq('id', courseId)
    .eq('status', 'published')
    .maybeSingle()
  if (course.error) return unavailable('course', course.error)
  if (!course.data) return fail('not_found')

  const [lectures, placements] = await Promise.all([
    client.from('lectures').select('id, title, position').eq('course_id', courseId),
    client.from('lecture_lessons').select('lecture_id, lesson_id, position').eq('course_id', courseId),
  ])
  if (lectures.error) return unavailable('lectures', lectures.error)
  if (placements.error) return unavailable('placements', placements.error)

  const lessonIds = [...new Set(placements.data.map((p) => p.lesson_id))]
  const [lessons, progress] = await Promise.all([
    client
      .from('lessons')
      .select('id, title, status, lesson_activities(count)')
      .in('id', lessonIds)
      .eq('status', 'published'),
    client
      .from('activity_progress')
      .select('lesson_id, activity_id')
      .eq('member_id', memberId)
      .in('lesson_id', lessonIds),
  ])
  if (lessons.error) return unavailable('lessons', lessons.error)
  if (progress.error) return unavailable('progress', progress.error)

  const map = buildCourseMap({
    lectures: lectures.data,
    placements: placements.data,
    lessons: lessons.data.map((l) => ({ id: l.id, title: l.title ?? '', status: l.status })),
    activityCounts: Object.fromEntries(lessons.data.map((l) => [l.id, l.lesson_activities[0]?.count ?? 0])),
    completedCounts: countCompleted(progress.data),
  })
  const { has_final_quiz: hasFinalQuiz, theme, ...row } = course.data
  return ok({ course: { ...row, theme: toTheme(theme), hasFinalQuiz }, map })
}

// The published course that places a lesson, for the way back from its summary. A lesson in several courses names the first by id.
// Any failure, a draft or deleted course included, names none: the summary then offers no map link.
export async function getLessonCourseId(client: SupabaseClient<Database>, lessonId: string): Promise<string | null> {
  const r = await client
    .from('lecture_lessons')
    .select('course_id, courses!inner(status, is_deleted)')
    .eq('lesson_id', lessonId)
    .eq('courses.status', 'published')
    .eq('courses.is_deleted', false)
    .order('course_id')
    .limit(1)
    .maybeSingle()
  return r.data?.course_id ?? null
}

function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`course-reads ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}
