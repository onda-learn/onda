import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { chooseKeepLearning, type KeepLearningTarget } from '@/features/learning/services/choose-keep-learning'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The lesson of the member's newest completed activity or answer. The member client reads only their own rows.
// A failed read means no last lesson: the keep-learning action then falls back to the first unfinished lesson.
async function lastWorkedLesson(client: Client, memberId: string): Promise<string | null> {
  const newest = (table: 'activity_progress' | 'question_attempts') =>
    client.from(table).select('lesson_id, created_at').eq('member_id', memberId).order('created_at', { ascending: false }).limit(1)
  const [progress, attempts] = await Promise.all([newest('activity_progress'), newest('question_attempts')])
  for (const r of [progress, attempts]) if (r.error) console.error(`home-reads lastWorkedLesson: ${r.error.code ?? 'error'}: ${r.error.message}`)
  const rows = [...(progress.data ?? []), ...(attempts.data ?? [])].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  return rows[0]?.lesson_id ?? null
}

export type Home = { courses: Course[]; otherLessons: LessonListItem[]; target: KeepLearningTarget | null }

export async function getHome(client: Client, memberId: string): Promise<Result<Home>> {
  const [list, last] = await Promise.all([listLessons(client, memberId), lastWorkedLesson(client, memberId)])
  if (!list.success) return list
  return ok({ ...list.data, target: chooseKeepLearning(list.data, last) })
}
