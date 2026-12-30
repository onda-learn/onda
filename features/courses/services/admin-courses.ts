import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { loadCourse, readRow, refused } from '@/features/courses/services/member-courses'
import { fail, ok, type Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'
import { readAll } from '@/server/supabase/read-all'
import type { Database } from '@/server/supabase/database.types'

// What an admin's own tool decides about any course. Every task checks the right first, from the current row, so a
// refusal tells nothing about the course.

type Client = SupabaseClient<Database>
type Row = Extract<Awaited<ReturnType<typeof readRow>>, { success: true }>['data']

export const noteSchema = z.strictObject({
  // Characters, as the database counts them: an emoji is one.
  note: z
    .string()
    .trim()
    .min(1)
    .refine((note) => [...note].length <= 500, 'A note holds at most 500 characters'),
})

async function adminOnly(client: Client, memberId: string): Promise<Result<null>> {
  const { data, error } = await client.from('members').select('is_admin').eq('id', memberId).maybeSingle()
  if (error) return refused('admin right', error)
  return data?.is_admin ? ok(null) : fail('not_admin')
}

const failed = (where: string, error: { code?: string }) =>
  // The right went away after the check.
  error.code === sqlstates.lessonMoveForbidden ? fail('not_admin') : refused(where, error)

export async function listOpenings(client: Client, memberId: string) {
  const admin = await adminOnly(client, memberId)
  if (!admin.success) return admin
  const { rows, error } = await readAll((from, to) =>
    client.rpc('courses_to_review').order('public_requested_at').order('id').range(from, to),
  )
  if (error) return failed('openings', error)
  return ok({
    items: rows.map((c) => ({
      courseId: c.id,
      title: c.title,
      owner: c.owner_display_name,
      requestedAt: c.public_requested_at,
    })),
    next: null,
  })
}

// `done`: the course is already as asked. A string: why the move cannot be made. Null: make it.
type Check = (course: Row) => 'done' | string | null

// An agent repeats after a timeout, so a move that already happened answers the course again.
async function move(
  client: Client,
  memberId: string,
  courseId: string,
  where: string,
  check: Check,
  run: () => PromiseLike<{ error: { code?: string } | null }>,
): Promise<Result<unknown>> {
  const admin = await adminOnly(client, memberId)
  if (!admin.success) return admin
  const course = await readRow(client, courseId)
  if (!course.success) return course
  let verdict = check(course.data)
  if (verdict === null) {
    const { error } = await run()
    if (error?.code === sqlstates.courseMoveNotFound) {
      // A request that overlapped this one may have made a move.
      const now = await readRow(client, courseId)
      if (!now.success) return now
      verdict = check(now.data)
      if (verdict === null) return failed(where, error)
    } else if (error) return failed(where, error)
  }
  if (verdict && verdict !== 'done') return fail('conflict', [{ field: 'status', message: verdict }])
  return loadCourse(client, memberId, courseId)
}

const declined = 'The request was declined. The owner can ask again.'

// Why no waiting request can be answered.
function unanswerable(c: Row) {
  if (c.audience === 'everyone') return 'The course is open to everyone already.'
  if (!c.public_requested_at) return 'The owner has not asked to open this course.'
  if (c.public_declined_at) return declined
  if (c.status === 'disabled') return 'The course is disabled. Enable it first.'
  return c.status === 'published' ? null : 'The course is not published. Its owner publishes it first.'
}

export const approveOpening = (client: Client, memberId: string, courseId: string) =>
  move(
    client,
    memberId,
    courseId,
    'approve',
    (c) => (c.audience === 'everyone' ? 'done' : unanswerable(c)),
    () => client.rpc('approve_public_course', { p_course: courseId }),
  )

export const declineOpening = (client: Client, memberId: string, courseId: string, note: string) =>
  move(
    client,
    memberId,
    courseId,
    'decline',
    (c) => (c.public_declined_at && c.public_decline_note === note ? 'done' : unanswerable(c)),
    () => client.rpc('decline_public_course', { p_course: courseId, p_note: note }),
  )

export const disableCourse = (client: Client, memberId: string, courseId: string, note: string) =>
  move(
    client,
    memberId,
    courseId,
    'disable',
    (c) => {
      if (c.status === 'disabled') return c.disable_note === note ? 'done' : 'The course is disabled already.'
      return c.status === 'draft' ? 'Only a published or unpublished course can be disabled.' : null
    },
    () => client.rpc('disable_course', { p_course: courseId, p_note: note }),
  )

export const enableCourse = (client: Client, memberId: string, courseId: string) =>
  move(
    client,
    memberId,
    courseId,
    'enable',
    (c) => (c.status === 'disabled' ? null : c.status === 'unpublished' ? 'done' : 'The course is not disabled.'),
    () => client.rpc('enable_course', { p_course: courseId }),
  )

// No function for this one: the policy lets an admin write the mark.
export async function featureCourse(client: Client, memberId: string, courseId: string, featured: boolean) {
  const admin = await adminOnly(client, memberId)
  if (!admin.success) return admin
  const course = await readRow(client, courseId)
  if (!course.success) return course
  const { data, error } = await client
    .from('courses')
    .update({ is_featured: featured })
    .eq('id', courseId)
    .eq('is_deleted', false)
    .select('id')
  if (error || data.length === 0) {
    // The right went away after the check, or the course did.
    const still = await adminOnly(client, memberId)
    if (!still.success) return still
    return error ? refused('feature', error) : fail('not_found')
  }
  return loadCourse(client, memberId, courseId)
}
