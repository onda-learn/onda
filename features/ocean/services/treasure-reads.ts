import type { SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'
import { readAll } from '@/server/supabase/read-all'
import { treasureIds, type Discovery, type TreasureId } from './treasures'

type Client = SupabaseClient<Database>

// Both functions derive the learner from the member client's JWT. Never send a member id.
export async function getTreasures(client: Client, lessonId?: string): Promise<Result<Discovery[]>> {
  const { rows, error } = await readAll((from, to) =>
    client
      .rpc('my_course_treasures', lessonId ? { p_lesson: lessonId } : {})
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to),
  )
  if (error) {
    console.error('my_course_treasures', error.code, error.message)
    return fail('unavailable')
  }
  return ok(rows.map((row) => ({ ...row, item: row.item == null ? null : (treasureIds[row.item - 1] ?? null) })))
}

export async function openTreasure(client: Client, id: string): Promise<Result<TreasureId>> {
  const { data, error } = await client.rpc('open_course_treasure', { p_id: id })
  if (error) {
    console.error('open_course_treasure', error.code, error.message)
    return fail('unavailable')
  }
  const item = treasureIds[data - 1]
  return item ? ok(item) : fail('not_found')
}
