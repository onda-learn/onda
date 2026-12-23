import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { chooseKeepLearning, type KeepLearningTarget } from '@/features/learning/services/choose-keep-learning'
import { chooseMyCourses } from '@/features/learning/services/choose-my-courses'
import { withCovers } from '@/features/learning/services/explore-reads'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { readAll } from '@/server/supabase/read-all'
import { ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The lesson of the member's newest completed activity or answer. The member client reads only their own rows.
// A failed read means no last lesson: the keep-learning action then falls back to the first unfinished lesson.
async function lastWorkedLesson(client: Client, memberId: string): Promise<string | null> {
  const newest = (table: 'activity_progress' | 'question_attempts') =>
    client
      .from(table)
      .select('lesson_id, created_at')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false })
      .limit(1)
  const [progress, attempts] = await Promise.all([newest('activity_progress'), newest('question_attempts')])
  for (const r of [progress, attempts])
    if (r.error) console.error(`home-reads lastWorkedLesson: ${r.error.code ?? 'error'}: ${r.error.message}`)
  const rows = [...(progress.data ?? []), ...(attempts.data ?? [])].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  )
  return rows[0]?.lesson_id ?? null
}

export type Home = {
  courses: Course[]
  otherLessons: LessonListItem[]
  target: KeepLearningTarget | null
  hasLessons: boolean
}

// The courses the member added or has progress in (E13-REQ-32). A failed read leaves the row out; the rest of the page stands.
async function myCourses(client: Client, memberId: string, courses: Course[]): Promise<Course[]> {
  const [added, progress] = await Promise.all([
    client.from('course_members').select('course_id, created_at').eq('member_id', memberId).eq('is_deleted', false),
    readAll((from, to) =>
      client
        .from('activity_progress')
        .select('lesson_id, created_at')
        .eq('member_id', memberId)
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
  ])
  for (const r of [added, progress])
    if (r.error) console.error(`home-reads myCourses: ${r.error.code ?? 'error'}: ${r.error.message}`)
  if (added.error || progress.error) return []
  const learned = new Map<string, string>()
  for (const p of progress.rows)
    if (p.created_at > (learned.get(p.lesson_id) ?? '')) learned.set(p.lesson_id, p.created_at)
  return withCovers(client, memberId, chooseMyCourses(courses, added.data, learned))
}

export async function getHome(client: Client, memberId: string): Promise<Result<Home>> {
  const [list, last] = await Promise.all([listLessons(client, memberId), lastWorkedLesson(client, memberId)])
  if (!list.success) return list
  const courses = await myCourses(client, memberId, list.data.courses)
  return ok({
    courses,
    otherLessons: list.data.otherLessons,
    target: chooseKeepLearning(list.data, last),
    hasLessons: list.data.courses.length + list.data.otherLessons.length > 0,
  })
}
