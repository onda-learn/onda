import type { SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

// The right comes from the current row, never from the session. The database checks it again on every write.
export async function requireAdmin(client: SupabaseClient<Database>, memberId: string): Promise<Result<null>> {
  const { data, error } = await client.from('members').select('is_admin').eq('id', memberId).maybeSingle()
  if (error) {
    // A code only: an error message can hold row data.
    console.error(`requireAdmin failed code=${error.code ?? 'unknown'}`)
    return fail('unavailable')
  }
  return data?.is_admin ? ok(null) : fail('not_admin')
}
