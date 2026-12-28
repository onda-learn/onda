import type { SupabaseClient } from '@supabase/supabase-js'
import { encodeCursor, PAGE_SIZE, type ListQuery } from '@/server/api/list-query'
import { requireActiveMember } from '@/server/auth/active-member'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>
// `waiting` is a shared lesson, or a submitted update, that no admin has answered. `declined` carries the admin's note.
export type MyLessonState = 'draft' | 'waiting' | 'declined' | 'published'
// `updates` is the lesson that this draft updates.
export type MyLesson = {
  id: string
  title: string
  state: MyLessonState
  note?: string
  edition: number
  updates?: string
}

function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`member-lessons ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

type StateColumns = {
  status: string
  declined_at: string | null
  submitted_at: string | null
  updates_lesson_id: string | null
}

export function stateOf(l: StateColumns): MyLessonState {
  if (l.status === 'published') return 'published'
  // An update stays a draft row: it waits once submitted. A shared lesson waits until an admin declines it.
  const sent = l.updates_lesson_id ? l.submitted_at !== null : l.status === 'shared'
  if (l.declined_at) return 'declined'
  return sent ? 'waiting' : 'draft'
}

// Every lesson the member wrote, newest first. RLS also shows other members' shared and published lessons, so the author filter is the list.
export async function listMyLessons(client: Client, memberId: string): Promise<Result<MyLesson[]>> {
  const { data, error } = await client
    .from('lessons')
    .select('id, title, status, declined_at, decline_note, submitted_at, edition, updates_lesson_id')
    .eq('created_by', memberId)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .order('id')
  if (error) return unavailable('listMyLessons', error)
  return ok(
    data.map((l) => ({
      id: l.id,
      title: l.title ?? '',
      state: stateOf(l),
      ...(l.decline_note ? { note: l.decline_note } : {}),
      edition: l.edition,
      ...(l.updates_lesson_id ? { updates: l.updates_lesson_id } : {}),
    })),
  )
}

// One page of the same lessons for the member's tool, newest first.
export async function pageMyLessons(client: Client, memberId: string, { search, after }: ListQuery) {
  let query = client
    .from('lessons')
    .select('id, title, status, declined_at, decline_note, submitted_at, edition, updates_lesson_id, created_at')
    .eq('created_by', memberId)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .order('id')
    .limit(PAGE_SIZE + 1)
  if (search) query = query.ilike('title', `%${search.replace(/[\\%_]/g, '\\$&')}%`)
  if (after) query = query.or(`created_at.lt."${after[0]}",and(created_at.eq."${after[0]}",id.gt.${after[1]})`)
  const { data, error } = await query
  if (error) return unavailable('pageMyLessons', error)
  const page = data.slice(0, PAGE_SIZE)
  const last = page.at(-1)
  return ok({
    items: page.map((l) => ({
      id: l.id,
      title: l.title ?? '',
      status: stateOf(l),
      note: l.decline_note,
      edition: l.edition,
      updates: l.updates_lesson_id,
    })),
    next: data.length > PAGE_SIZE && last ? encodeCursor([last.created_at, last.id]) : null,
  })
}

// The database sets the author from the session, so the member id is only for the active check.
export async function createDraft(
  client: Client,
  memberId: string,
  contentLanguage: string,
): Promise<Result<{ id: string }>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { data, error } = await client
    .from('lessons')
    .insert({ content_language: contentLanguage })
    .select('id')
    .single()
  if (error) return unavailable('createDraft', error)
  return ok({ id: data.id })
}

// Only the author's own draft: RLS refuses another's, and the filters refuse a lesson that has left draft.
export async function deleteDraft(client: Client, memberId: string, lessonId: string): Promise<Result<null>> {
  const { data, error } = await client
    .from('lessons')
    .update({ is_deleted: true })
    .eq('id', lessonId)
    .eq('created_by', memberId)
    .eq('status', 'draft')
    .eq('is_deleted', false)
    .select('id')
  if (error) return unavailable('deleteDraft', error)
  return data.length > 0 ? ok(null) : fail('not_found')
}
