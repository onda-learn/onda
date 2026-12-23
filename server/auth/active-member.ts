import type { SupabaseClient } from '@supabase/supabase-js'
// Relative imports: the worker runs this file without the `@/` alias.
import { fail, ok, type Result } from '../result.ts'
import type { Database } from '../supabase/database.types.ts'

// RLS shows a member their own row only while active (ADR-0010), so no row means suspended or removed.
export async function requireActiveMember(client: SupabaseClient<Database>, memberId: string): Promise<Result<null>> {
  const { data, error } = await client.from('members').select('id').eq('id', memberId).maybeSingle()
  if (error) {
    console.error(`requireActiveMember: ${error.code}: ${error.message}`)
    return fail('unavailable')
  }
  return data ? ok(null) : fail('forbidden')
}
