import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { managedCourse } from '@/features/courses/services/member-courses'
import { titlePage } from '@/features/shared/title-page'
import type { ListQuery } from '@/server/api/list-query'
import { fail, ok, type Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'
import type { Database } from '@/server/supabase/database.types'

// The members of a course, for the own tool of its owner or of an admin. Every task checks that right first.

type Client = SupabaseClient<Database>

export const candidateSearchSchema = z.strictObject({ search: z.string().trim().min(2).max(200) })

const notActive = () => fail('invalid', [{ field: 'memberId', message: 'This is not an active member. Search again.' }])
const isId = (value: string) => z.uuid().safeParse(value).success

const SHOWN = 20

function refused(where: string, error: { code?: string }): Result<never> {
  // Text that cannot be stored: Postgres refuses U+0000 (22P05), PostgREST a lone surrogate (PGRST102).
  if (error.code === '22P05' || error.code === 'PGRST102')
    return fail('invalid', [{ field: 'search', message: 'The text holds a character that cannot be stored' }])
  // Deleted since the first check.
  if (error.code === sqlstates.courseMoveNotFound) return fail('not_found')
  // A code only: an error message can hold row data.
  console.error(`course-members ${where} failed code=${error.code ?? 'unknown'}`)
  return fail('unavailable')
}

export async function findCandidates(
  client: Client,
  memberId: string,
  courseId: string,
  { search }: z.output<typeof candidateSearchSchema>,
) {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  const { data, error } = await client.rpc('course_candidates', { p_course: courseId, p_search: search })
  // The function gives one past what is shown.
  return error ? refused('candidates', error) : ok({ items: data.slice(0, SHOWN), more: data.length > SHOWN })
}

export async function pageMembers(client: Client, memberId: string, courseId: string, query: ListQuery) {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  const page = await titlePage(async (after, limit) => {
    const { data, error } = await client.rpc('course_member_names', {
      p_course: courseId,
      // The function takes null for "from the top"; the generated type does not say so.
      p_after_at: (after?.[0] ?? null) as string,
      p_after_id: (after?.[1] ?? null) as string,
      p_limit: limit,
    })
    return error ? refused('members', error) : ok(data.map(({ name, ...row }) => ({ ...row, title: name })))
  }, query)
  if (!page.success) return page
  return ok({ items: page.data.items.map(({ id, title }) => ({ id, name: title })), next: page.data.next })
}

// A direct insert, so the policy decides who may be added.
export async function addMember(client: Client, memberId: string, courseId: string, added: string) {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  if (!isId(added)) return notActive()
  // Already on the list, even when suspended since: the insert policy would refuse that member.
  const live = await client
    .from('course_members')
    .select('id')
    .eq('course_id', courseId)
    .eq('member_id', added)
    .eq('is_deleted', false)
    .maybeSingle()
  if (live.error) return refused('add', live.error)
  if (live.data) return ok({})
  const { error } = await client.from('course_members').insert({ course_id: courseId, member_id: added })
  // A request that overlapped this one added them.
  if (!error || error.code === '23505') return ok({})
  // The policy refuses a suspended or removed member, and an id nobody has. The answer does not say which.
  return error.code === '42501' || error.code === '23503' ? notActive() : refused('add', error)
}

export async function removeMember(client: Client, memberId: string, courseId: string, removed: string) {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  if (!isId(removed)) return ok({})
  const { error } = await client
    .from('course_members')
    .update({ is_deleted: true })
    .eq('course_id', courseId)
    .eq('member_id', removed)
    .eq('is_deleted', false)
  return error ? refused('remove', error) : ok({})
}
