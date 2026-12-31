import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course } from '@/features/learning/components/lesson-list'
import { chooseFeatured, chooseMyCourses } from '@/features/learning/services/choose-my-courses'
import { withCovers } from '@/features/learning/services/explore-reads'
import type { NextLesson } from '@/features/learning/services/choose-keep-learning'
import { nextLesson, readCourses, readProgress } from '@/features/learning/services/learner-courses'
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

export type Home = NextLesson & { courses: Course[]; featured: Course[] }

// The courses that Home can show, before their lessons are read: those the member was added to and those marked featured.
// Read together, so a failed read of the first cannot promote a course from My courses.
async function homeCourseIds(client: Client, memberId: string) {
  const [added, featured] = await Promise.all([
    readAll((from, to) =>
      client
        .from('course_members')
        .select('course_id, created_at')
        .eq('member_id', memberId)
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    ),
    // ponytail: every featured course is read, not the newest few. An admin marks them by hand, so there are few.
    readAll((from, to) =>
      client.from('courses').select('id').eq('status', 'published').eq('is_featured', true).order('id').range(from, to),
    ),
  ])
  for (const r of [added, featured])
    if (r.error) console.error(`home-reads courses: ${r.error.code ?? 'error'}: ${r.error.message}`)
  return added.error || featured.error ? null : { added: added.rows, featured: featured.rows.map((c) => c.id) }
}

export async function getHome(client: Client, memberId: string): Promise<Result<Home>> {
  const [progress, last, ids] = await Promise.all([
    readProgress(client, memberId),
    lastWorkedLesson(client, memberId),
    homeCourseIds(client, memberId),
  ])
  if (!progress.success) return progress
  const { completed, learned } = progress.data
  const list = await readCourses(
    client,
    {
      courseIds: ids ? [...ids.added.map((a) => a.course_id), ...ids.featured] : [],
      lessonIds: [...learned.keys(), ...(last ? [last] : [])],
    },
    completed,
  )
  if (!list.success) return list
  const mine = ids ? chooseMyCourses(list.data.courses, ids.added, learned) : []
  const featured = ids ? chooseFeatured(list.data.courses, mine) : []
  const [next, cards] = await Promise.all([
    nextLesson(client, list.data, last, completed),
    withCovers(client, memberId, [...mine, ...featured]),
  ])
  if (!next.success) return next
  return ok({ ...next.data, courses: cards.slice(0, mine.length), featured: cards.slice(mine.length) })
}
