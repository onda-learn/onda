import type { SupabaseClient } from '@supabase/supabase-js'
import { getLessonView, type LessonView } from '@/features/learning/services/lesson-reads'
import {
  readLessonExtras,
  type DraftFlashcard,
  type DraftNote,
  type DraftReference,
} from '@/features/lessons/services/lesson-extras'
import { moveFailure } from '@/features/lessons/services/lesson-sharing'
import { requireActiveMember } from '@/server/auth/active-member'
import { singleChoiceKeySchema } from '@/server/lessons/lesson-content'
import { fail, ok, type Result } from '@/server/result'
import { readAll } from '@/server/supabase/read-all'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

export type LessonToReview = { id: string; title: string; author: string; sharedAt: string; isUpdate: boolean }
export type ReviewKey = { correctChoiceId: string; explanations: Record<string, string> }
export type LessonForReview = {
  view: LessonView
  keys: Record<string, ReviewKey>
  flashcards: DraftFlashcard[]
  notes: DraftNote[]
  references: DraftReference[]
  waiting: boolean
  // The content the admin read. An approval names it.
  version: number
  isUpdate: boolean
}

// Shared lessons and submitted updates that wait for an answer, the oldest first. The database refuses a caller who is not an admin now.
export async function listLessonsToReview(client: Client, memberId: string): Promise<Result<LessonToReview[]>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { rows, error } = await readAll((from, to) => client.rpc('lessons_to_review').range(from, to))
  if (error) return moveFailure('listLessonsToReview', error)
  return ok(
    rows.map((l) => ({
      id: l.id,
      title: l.title ?? '',
      author: l.author_name,
      sharedAt: l.shared_at,
      isUpdate: l.is_update,
    })),
  )
}

// The lesson as a learner reads it, plus the answer keys, the flashcards that approval publishes and the author's
// notes. An admin reads them for a shared or published lesson, or a submitted update, through RLS; the current members
// row decides who is an admin.
export async function readLessonForReview(
  client: Client,
  memberId: string,
  lessonId: string,
): Promise<Result<LessonForReview>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  if (!(await isAdminNow(client, memberId))) return fail('forbidden')
  // The lesson row is read before the parts, so a save in between shows as a stale version at approval.
  const meta = await client
    .from('lessons')
    .select('status, declined_at, submitted_at, updates_lesson_id, version')
    .eq('id', lessonId)
    .maybeSingle()
  // Not a uuid: getLessonView answers not_found.
  if (meta.error && meta.error.code !== '22P02') return moveFailure('readLessonForReview lesson', meta.error)
  if (!meta.data || (meta.data.status === 'draft' && !meta.data.submitted_at)) return fail('not_found')
  const view = await getLessonView(client, memberId, lessonId)
  if (!view.success) return view
  const keys = await client.from('quiz_question_keys').select('question_id, key').eq('lesson_id', lessonId)
  if (keys.error) return moveFailure('readLessonForReview keys', keys.error)
  const parsed: Record<string, ReviewKey> = {}
  for (const row of keys.data) {
    const key = singleChoiceKeySchema.safeParse(row.key)
    if (key.success)
      parsed[row.question_id] = { correctChoiceId: key.data.correct_choice_id, explanations: key.data.explanations }
  }
  const extras = await readLessonExtras(client, lessonId)
  if (extras.error) return moveFailure('readLessonForReview extras', extras.error)
  const { status, declined_at, submitted_at, updates_lesson_id, version } = meta.data
  return ok({
    view: view.data,
    keys: parsed,
    ...extras.data,
    waiting: submitted_at !== null || (status === 'shared' && declined_at === null),
    version,
    isUpdate: updates_lesson_id !== null,
  })
}

// The caller passed the active-member check, so a refusal here means the admin right is gone.
function answerFailure(where: string, error: Parameters<typeof moveFailure>[1]): Result<never> {
  const failure = moveFailure(where, error)
  return !failure.success && failure.error === 'forbidden' ? fail('not_admin') : failure
}

export async function approveLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  version: number,
): Promise<Result<null>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { error } = await client.rpc('approve_lesson', { p_lesson: lessonId, p_version: version })
  return error ? answerFailure('approveLesson', error) : ok(null)
}

export async function declineLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  version: number,
  note: string,
): Promise<Result<null>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { error } = await client.rpc('decline_lesson', { p_lesson: lessonId, p_version: version, p_note: note })
  return error ? answerFailure('declineLesson', error) : ok(null)
}

// An admin removes any shared or published lesson. The policy checks the right in the current row, so a revoked
// admin matches nothing. They read that the right is gone, not that the lesson is.
export async function removeLessonAsAdmin(client: Client, memberId: string, lessonId: string): Promise<Result<null>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { data, error } = await client
    .from('lessons')
    .update({ is_deleted: true })
    .eq('id', lessonId)
    .in('status', ['shared', 'published'])
    .eq('is_deleted', false)
    .select('id')
  if (error) return moveFailure('removeLessonAsAdmin', error)
  if (data.length > 0) return ok(null)
  const right = await client.from('members').select('is_admin').eq('id', memberId).maybeSingle()
  if (right.error) return moveFailure('removeLessonAsAdmin right', right.error)
  if (!right.data) return fail('forbidden')
  return fail(right.data.is_admin ? 'not_found' : 'not_admin')
}

// Whether the member is an admin now. It grants nothing: every answer is checked again in the database.
export async function isAdminNow(client: Client, memberId: string): Promise<boolean> {
  const { data } = await client.from('members').select('is_admin').eq('id', memberId).maybeSingle()
  return data?.is_admin === true
}
