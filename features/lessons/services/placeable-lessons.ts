import type { SupabaseClient } from '@supabase/supabase-js'
import { stateOf } from '@/features/lessons/services/member-lessons'
import { titlePage } from '@/features/shared/title-page'
import type { ListQuery } from '@/server/api/list-query'
import { fail, ok } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The lessons that the member may put in a course of theirs. RLS also shows other members' shared lessons,
// which a course never takes, so the filter is part of the rule.
export async function pagePlaceableLessons(client: Client, memberId: string, query: ListQuery) {
  const page = await titlePage(async (after, limit) => {
    let read = client
      .from('lessons')
      .select('id, title, status, declined_at, submitted_at, updates_lesson_id, created_at')
      .eq('is_deleted', false)
      .or(`status.eq.published,and(status.eq.shared,created_by.eq.${memberId})`)
      .order('created_at', { ascending: false })
      .order('id')
      .limit(limit)
    if (after) read = read.or(`created_at.lt."${after[0]}",and(created_at.eq."${after[0]}",id.gt.${after[1]})`)
    const { data, error } = await read
    if (error) {
      console.error(`placeable-lessons: ${error.code}: ${error.message}`)
      return fail('unavailable')
    }
    return ok(data.map((l) => ({ ...l, title: l.title ?? '' })))
  }, query)
  if (!page.success) return page
  const items = page.data.items.map((l) => ({ id: l.id, title: l.title, status: stateOf(l) }))
  return ok({ items, next: page.data.next })
}
