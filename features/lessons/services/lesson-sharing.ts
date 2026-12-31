import type { SupabaseClient } from '@supabase/supabase-js'
import { requireActiveMember } from '@/server/auth/active-member'
import {
  validateLessonForPublication,
  type PublicationRule,
  type UnmetRule,
} from '@/server/lessons/validate-lesson-for-publication'
import type { ImageFileFact } from '@/server/lessons/slide-image-refs'
import { fail, ok, type ErrorCode, type Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The answer to a share: the lesson moved, or the rules it still breaks. Unmet rules are an answer, not a failure.
// `rules` names each broken rule once, for the screen. `unmet` says where each one is broken.
export type ShareOutcome =
  | { outcome: 'shared' | 'published' | 'updated' | 'submitted' }
  | { outcome: 'unmet'; rules: PublicationRule[]; unmet: UnmetRule[] }

// Each custom SQLSTATE of the move functions (server/sqlstates.ts) is one code of the registry.
const refusals: Record<string, ErrorCode> = {
  [sqlstates.lessonMoveNotFound]: 'not_found',
  [sqlstates.lessonVersionStale]: 'conflict',
  [sqlstates.lessonMoveForbidden]: 'forbidden',
  [sqlstates.declineNoteInvalid]: 'invalid',
  [sqlstates.lessonNotPublishable]: 'invalid',
  '23514': 'invalid',
}

export function moveFailure(where: string, error: { code?: string; message: string }): Result<never> {
  const code = error.code ? refusals[error.code] : undefined
  if (code) return fail(code)
  console.error(`lesson-sharing ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

// The server validates the publication rules (ADR-0012 decision 6), then names the version it read. The author reads the
// draft and its keys through RLS, so no one else's draft gets here. A save that raced the share fails on the version.
// `imageFacts` reads the `files` rows the slides name, with the service client (see server/privileged/slide-images.ts).
export async function shareLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  imageFacts: (contents: unknown[]) => Promise<Result<ImageFileFact[]>>,
): Promise<Result<ShareOutcome>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active

  const lesson = await client
    .from('lessons')
    .select('id, title, goal, version')
    .eq('id', lessonId)
    .eq('created_by', memberId)
    .eq('status', 'draft')
    .eq('is_deleted', false)
    .maybeSingle()
  if (lesson.error) return moveFailure('shareLesson lesson', lesson.error)
  if (!lesson.data) return fail('not_found')

  const [activities, questions, keys] = await Promise.all([
    client
      .from('lesson_activities')
      .select('id, kind, position, content, file_id, is_optional')
      .eq('lesson_id', lessonId)
      .order('position'),
    client
      .from('quiz_questions')
      .select('id, activity_id, position, content')
      .eq('lesson_id', lessonId)
      .order('position'),
    client.from('quiz_question_keys').select('question_id, key').eq('lesson_id', lessonId),
  ])
  for (const r of [activities, questions, keys]) if (r.error) return moveFailure('shareLesson parts', r.error)

  const images = await imageFacts(activities.data!.filter((a) => a.kind === 'slides').map((a) => a.content))
  if (!images.success) return images
  const keyOf = new Map(keys.data!.map((k) => [k.question_id, k.key]))
  const unmet = validateLessonForPublication({
    title: lesson.data.title,
    goal: lesson.data.goal,
    imageFiles: images.data,
    activities: activities.data!.flatMap((a) =>
      a.kind === 'video' || a.kind === 'slides' || a.kind === 'quiz'
        ? [
            {
              kind: a.kind,
              content: a.content,
              file_id: a.file_id,
              isOptional: a.is_optional,
              questions: questions
                .data!.filter((q) => q.activity_id === a.id)
                .map((q) => ({ content: q.content, key: keyOf.get(q.id) })),
            },
          ]
        : [],
    ),
  })
  if (unmet.length > 0) return ok({ outcome: 'unmet', rules: [...new Set(unmet.map((u) => u.rule))], unmet })

  const { data, error } = await client.rpc('share_lesson', { p_lesson: lessonId, p_version: lesson.data.version })
  if (error) return moveFailure('shareLesson', error)
  return ok({ outcome: data === 'published' || data === 'updated' || data === 'submitted' ? data : 'shared' })
}

// A new draft of the caller, with the content of a lesson they shared.
export async function copyLesson(client: Client, memberId: string, lessonId: string): Promise<Result<{ id: string }>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { data, error } = await client.rpc('copy_lesson', { p_lesson: lessonId })
  return error ? moveFailure('copyLesson', error) : ok({ id: data })
}

// The caller's open update of a shared or published lesson of theirs: a draft that sharing moves into that lesson.
export async function startLessonUpdate(
  client: Client,
  memberId: string,
  lessonId: string,
): Promise<Result<{ id: string }>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { data, error } = await client.rpc('start_lesson_update', { p_lesson: lessonId })
  return error ? moveFailure('startLessonUpdate', error) : ok({ id: data })
}

// The author takes back a shared lesson. A draft goes through `deleteDraft`; RLS refuses a published one.
export async function removeSharedLesson(client: Client, memberId: string, lessonId: string): Promise<Result<null>> {
  const { data, error } = await client
    .from('lessons')
    .update({ is_deleted: true })
    .eq('id', lessonId)
    .eq('created_by', memberId)
    .eq('status', 'shared')
    .eq('is_deleted', false)
    .select('id')
  if (error) return moveFailure('removeSharedLesson', error)
  return data.length > 0 ? ok(null) : fail('not_found')
}
