import type { SupabaseClient } from '@supabase/supabase-js'
import { getLessonView, type LessonView } from '@/features/learning/services/lesson-reads'
import type { Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'
import type { Database } from '@/server/supabase/database.types'

const refusals: string[] = [sqlstates.lessonNotShared, sqlstates.lessonMoveForbidden]

// Stands in for an accept screen that Onda does not have yet: opening a shared lesson's link accepts the share.
export async function openLesson(
  client: SupabaseClient<Database>,
  memberId: string,
  lessonId: string,
): Promise<Result<LessonView>> {
  const first = await getLessonView(client, memberId, lessonId)
  if (first.success || first.error !== 'not_found') return first

  const { error } = await client.rpc('accept_lesson_share', { p_lesson: lessonId })
  if (!error) return getLessonView(client, memberId, lessonId)
  if (!refusals.includes(error.code)) console.error(`open-lesson accept: ${error.code}: ${error.message}`)
  return first
}
