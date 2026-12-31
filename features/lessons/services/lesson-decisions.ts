import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import {
  approveLesson,
  declineLesson,
  listLessonsToReview,
  removeLessonAsAdmin,
} from '@/features/lessons/services/lesson-review'
import { removeSharedLesson } from '@/features/lessons/services/lesson-sharing'
import { requireAdmin } from '@/server/auth/require-admin'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

// What a member's own tool decides about a lesson that left its author: an admin's review, and a removal. The screens
// call the same moves. The answers here also say what the caller can do next.

type Client = SupabaseClient<Database>

// The database holds a version as a 32-bit integer.
const version = z.int32().positive()
export const approvalSchema = z.strictObject({ version })
export const refusalSchema = z.strictObject({
  version,
  // Characters, as the database counts them: an emoji is one.
  note: z
    .string()
    .trim()
    .min(1)
    .refine((note) => [...note].length <= 500, 'A note holds at most 500 characters'),
})

// RLS decides what the caller finds: an admin never finds another member's draft before it was sent.
async function findLesson(client: Client, lessonId: string) {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  const { data, error } = await client
    .from('lessons')
    .select('id, status, created_by, updates_lesson_id')
    .eq('id', lessonId)
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) {
    // A code only: an error message can hold row data.
    console.error(`lesson-decisions lesson failed code=${error.code ?? 'unknown'}`)
    return fail('unavailable')
  }
  return data ? ok(data) : fail('not_found')
}

export async function listReviews(client: Client, memberId: string) {
  const admin = await requireAdmin(client, memberId)
  if (!admin.success) return admin
  const waiting = await listLessonsToReview(client, memberId)
  if (!waiting.success) return waiting
  return ok({
    items: waiting.data.map(({ id, title, author, sharedAt, isUpdate }) => ({
      id,
      title,
      author,
      sentAt: sharedAt,
      update: isUpdate,
    })),
    next: null,
  })
}

async function decide(
  client: Client,
  memberId: string,
  lessonId: string,
  status: 'published' | 'declined',
  move: () => Promise<Result<null>>,
): Promise<Result<{ status: 'published' | 'declined'; path: string }>> {
  const admin = await requireAdmin(client, memberId)
  if (!admin.success) return admin
  const lesson = await findLesson(client, lessonId)
  if (!lesson.success) return lesson
  const moved = await move()
  // An approved update is gone, so the path is the one of the lesson that took its content.
  if (moved.success) return ok({ status, path: `/lessons/${lesson.data.updates_lesson_id ?? lessonId}` })
  if (moved.error === 'conflict')
    return fail('conflict', [
      { field: 'version', message: 'The lesson changed since you read it. Read it again before you decide.' },
    ])
  // The lesson was there a moment ago: it does not wait, or another admin answered first.
  if (moved.error === 'not_found')
    return fail('conflict', [{ field: 'id', message: 'This lesson does not wait for review.' }])
  return moved
}

export const approveReview = (client: Client, memberId: string, lessonId: string, read: number) =>
  decide(client, memberId, lessonId, 'published', () => approveLesson(client, memberId, lessonId, read))

export const declineReview = (client: Client, memberId: string, lessonId: string, read: number, note: string) =>
  decide(client, memberId, lessonId, 'declined', () => declineLesson(client, memberId, lessonId, read, note))

export async function removeLesson(client: Client, memberId: string, lessonId: string): Promise<Result<object>> {
  const lesson = await findLesson(client, lessonId)
  if (!lesson.success) return lesson
  const { status, created_by } = lesson.data
  if (status === 'draft')
    return fail('conflict', [{ field: 'id', message: 'This is a draft. Only its author deletes it, as a draft.' }])
  const admin = await requireAdmin(client, memberId)
  if (!admin.success && admin.error !== 'not_admin') return admin
  if (!admin.success && created_by !== memberId) return fail('forbidden')
  if (!admin.success && status === 'published')
    return fail('forbidden', [{ field: 'id', message: 'Only an admin removes a published lesson.' }])
  const removed = await (admin.success ? removeLessonAsAdmin : removeSharedLesson)(client, memberId, lessonId)
  return removed.success ? ok({}) : removed
}
