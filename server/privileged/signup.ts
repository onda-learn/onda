import type { AuthError, SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'
import type { SignInMethod } from '@/server/settings/sign-in-method'
import type { Database } from '@/server/supabase/database.types'

// Sign-up as a self-service invitation (ADR-0047). No session exists, so the domain list is the only gate.

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`signup ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

// A read error closes sign-up.
export async function signUpOpen(service: SupabaseClient<Database>): Promise<boolean> {
  const { data, error } = await service.from('signup_domains').select('domain').limit(1)
  if (error) failure('signUpOpen', error)
  return !error && data.length > 0
}

// Nothing was sent, so a retry must not read as throttled. Lower case, as the claim stores it.
export async function releaseClaim(service: SupabaseClient<Database>, email: string): Promise<void> {
  const { error } = await service
    .from('signup_requests')
    .update({ requested_at: new Date(0).toISOString() })
    .eq('email', email.toLowerCase())
  if (error) failure('release', error)
}

export async function signUp(
  service: SupabaseClient<Database>,
  { email, method }: { email: string; method: SignInMethod },
): Promise<Result<{ fresh: boolean }>> {
  const at = email.lastIndexOf('@')
  if (at < 1) return fail('forbidden')
  const domain = email.slice(at + 1).toLowerCase()
  const listed = await service.from('signup_domains').select('domain').eq('domain', domain).maybeSingle()
  if (listed.error) return failure('list', listed.error)
  if (!listed.data) return fail('forbidden')

  // Lower case, so changing the case of an address does not skip the interval.
  const address = email.toLowerCase()
  const claim = await service.rpc('claim_signup_request', { p_email: address })
  if (claim.error) return failure('claim', claim.error)
  if (claim.data === 'full') return fail('unavailable')
  if (claim.data === 'wait') return ok({ fresh: false })

  const outage = async (cause: AuthError) => {
    await releaseClaim(service, address)
    return failure(method, cause)
  }

  if (method === 'otp') {
    const { error } = await service.auth.admin.createUser({ email, email_confirm: true })
    // An address with an account reads as a new one, so the answer never tells whether it exists.
    return error && error.code !== 'email_exists' ? outage(error) : ok({ fresh: true })
  }
  // The flag lets the invite template word a self sign-up differently from an operator invitation.
  let { error }: { error: AuthError | null } = await service.auth.admin.inviteUserByEmail(email, {
    data: { signup: true },
  })
  // An account may still lack a password, for example after a used link. Recovery gives its owner a way in.
  if (error?.code === 'email_exists') ({ error } = await service.auth.resetPasswordForEmail(email))
  // Answering alike on the email limit keeps the answer independent of whether the account exists.
  return error && error.code !== 'over_email_send_rate_limit' ? outage(error) : ok({ fresh: true })
}
