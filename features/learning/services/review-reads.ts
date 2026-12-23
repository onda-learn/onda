import type { SupabaseClient } from '@supabase/supabase-js'
import { replayPositionOf } from '@/features/learning/services/replay-position'
import { fail, ok, type Result } from '@/server/result'
import type { ReviewCard } from '@/server/privileged/review-records'
import type { Database } from '@/server/supabase/database.types'

// For each question of a session: the lesson step of the Video before its Quiz, as a link. One batch for all questions.
export async function replayLinks(
  client: SupabaseClient<Database>,
  cards: ReviewCard[],
): Promise<Result<Map<string, string>>> {
  const questions = cards.flatMap((c) => (c.kind === 'question' ? [c] : []))
  if (questions.length === 0) return ok(new Map())
  const [rows, activities] = await Promise.all([
    client
      .from('quiz_questions')
      .select('id, lesson_id, activity_id')
      .in(
        'id',
        questions.map((q) => q.question.id),
      ),
    client
      .from('lesson_activities')
      .select('id, lesson_id, kind, position')
      .in('lesson_id', [...new Set(questions.map((q) => q.lessonId))]),
  ])
  if (rows.error || activities.error) return fail('unavailable')
  const links = new Map<string, string>()
  for (const q of rows.data) {
    const own = activities.data.filter((a) => a.lesson_id === q.lesson_id)
    const quizPosition = own.find((a) => a.id === q.activity_id)?.position ?? 1
    links.set(q.id, `/lessons/${q.lesson_id}/${replayPositionOf(own, quizPosition)}?from=review`)
  }
  return ok(links)
}
