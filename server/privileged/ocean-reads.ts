import type { SupabaseClient } from '@supabase/supabase-js'
import type { StepCompletion } from '@/features/ocean/services/derive-ocean'
import { requireActiveMember } from '@/server/auth/active-member'
import { readAll } from '@/server/supabase/read-all'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

// What My Ocean derives from (E06). The member's own rows come through the member client, so RLS alone
// decides whose they are. The service client reads lesson facts only: titles and activity counts of the
// lessons those rows name. It takes no member id, so it cannot return another member's data (E06-REQ-03.5).
// It is needed because a member cannot read a removed lesson, yet its coral and stars stay (E06-REQ-02.5).
type Client = SupabaseClient<Database>
export type Deps = { member: Client; service: Client }

export type OceanFacts = {
  completions: StepCompletion[]
  attempts: { lessonId: string; at: string }[]
  ratings: { at: string; endsReview: boolean }[]
  activityCounts: Record<string, number>
  // null: the lesson was removed or is gated from this member. Its title is no longer shown, its coral stays.
  titles: Record<string, string | null>
}

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`ocean-reads ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

export async function readOceanFacts({ member, service }: Deps, memberId: string): Promise<Result<OceanFacts>> {
  const active = await requireActiveMember(member, memberId)
  if (!active.success) return active

  const [progress, attempts, ratings] = await Promise.all([
    readAll((from, to) =>
      member
        .from('activity_progress')
        .select('lesson_id, activity_id, created_at')
        .eq('member_id', memberId)
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) =>
      member
        .from('question_attempts')
        .select('lesson_id, created_at')
        .eq('member_id', memberId)
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
    readAll((from, to) =>
      member
        .from('review_ratings')
        .select('created_at, ends_review')
        .eq('member_id', memberId)
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
  ])
  if (progress.error) return failure('progress', progress.error)
  if (attempts.error) return failure('attempts', attempts.error)
  if (ratings.error) return failure('ratings', ratings.error)

  const lessonIds = [...new Set([...progress.rows.map((r) => r.lesson_id), ...attempts.rows.map((r) => r.lesson_id)])]
  const [lessons, activities, readable] =
    lessonIds.length === 0
      ? [
          { rows: [] as { id: string; title: string | null; is_deleted: boolean }[], error: null },
          { rows: [] as { id: string; lesson_id: string; retired_at: string | null }[], error: null },
          { rows: [] as { id: string }[], error: null },
        ]
      : await Promise.all([
          readAll((from, to) =>
            service.from('lessons').select('id, title, is_deleted').in('id', lessonIds).order('id').range(from, to),
          ),
          readAll((from, to) =>
            service
              .from('lesson_activities')
              .select('id, lesson_id, retired_at')
              .in('lesson_id', lessonIds)
              .order('id')
              .range(from, to),
          ),
          // RLS lists the lessons this member may read now: a lesson this member can no longer read shows no title (ADR-0040 decision 9).
          readAll((from, to) => member.from('lessons').select('id').in('id', lessonIds).order('id').range(from, to)),
        ])
  if (lessons.error) return failure('lessons', lessons.error)
  if (activities.error) return failure('activities', activities.error)
  if (readable.error) return failure('readable lessons', readable.error)
  const open = new Set(readable.rows.map((l) => l.id))

  const activityCounts: Record<string, number> = {}
  const retired = new Set<string>()
  for (const a of activities.rows) {
    if (a.retired_at) retired.add(a.id)
    else activityCounts[a.lesson_id] = (activityCounts[a.lesson_id] ?? 0) + 1
  }
  return ok({
    completions: progress.rows.map((r) => ({
      lessonId: r.lesson_id,
      activityId: r.activity_id,
      at: r.created_at,
      ...(retired.has(r.activity_id) && { retired: true as const }),
    })),
    attempts: attempts.rows.map((r) => ({ lessonId: r.lesson_id, at: r.created_at })),
    ratings: ratings.rows.map((r) => ({ at: r.created_at, endsReview: r.ends_review })),
    activityCounts,
    titles: Object.fromEntries(lessons.rows.map((l) => [l.id, l.is_deleted || !open.has(l.id) ? null : l.title])),
  })
}
