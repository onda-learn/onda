import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'

// AD-10: a token that fails verification means signed out; an Auth outage means unavailable
// and never signs the member out. Never trust getSession(): getClaims() verifies the token.
export async function verifySession(
  auth: Pick<SupabaseClient['auth'], 'getClaims'>,
): Promise<Result<{ memberId: string }>> {
  try {
    const { data, error } = await auth.getClaims()
    if (error) return fail(isAuthRetryableFetchError(error) ? 'unavailable' : 'unauthenticated')
    const memberId = data?.claims.sub
    return memberId ? ok({ memberId }) : fail('unauthenticated')
  } catch {
    return fail('unavailable')
  }
}
