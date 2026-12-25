import type { AuthError, SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'
import type { SignInMethod } from '@/server/settings/sign-in-method'
import type { Database } from '@/server/supabase/database.types'

// Sign-up as a self-service invitation (ADR-0047). No session exists, so the domain list is the only gate.

// The function needs no session, so this caps what a script can send and create in an hour.
const HOURLY_LIMIT = 120
const ADDRESS_INTERVAL_MS = 60_000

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

export async function signUp(
  service: SupabaseClient<Database>,
  { email, method }: { email: string; method: SignInMethod },
): Promise<Result<null>> {
  const at = email.lastIndexOf('@')
  if (at < 1) return fail('forbidden')
  const domain = email.slice(at + 1).toLowerCase()
  const listed = await service.from('signup_domains').select('domain').eq('domain', domain).maybeSingle()
  if (listed.error) return failure('list', listed.error)
  if (!listed.data) return fail('forbidden')

  // Lower case, so changing the case of an address does not skip the interval.
  const address = email.toLowerCase()
  const requests = () => service.from('signup_requests')
  const now = Date.now()
  const recent = await requests()
    .select('*', { count: 'exact', head: true })
    .gte('requested_at', new Date(now - 3_600_000).toISOString())
  if (recent.error) return failure('limit', recent.error)
  if ((recent.count ?? 0) >= HOURLY_LIMIT) return fail('unavailable')
  const last = await requests().select('requested_at').eq('email', address).maybeSingle()
  if (last.error) return failure('interval', last.error)
  if (last.data && now - Date.parse(last.data.requested_at) < ADDRESS_INTERVAL_MS) return ok(null)
  const stored = await requests().upsert({ email: address, requested_at: new Date(now).toISOString() })
  if (stored.error) return failure('request', stored.error)

  if (method === 'otp') {
    const { error } = await service.auth.admin.createUser({ email, email_confirm: true })
    // An address with an account reads as a new one, so the answer never tells whether it exists.
    return error && error.code !== 'email_exists' ? failure(method, error) : ok(null)
  }
  // The flag lets the invite template word a self sign-up differently from an operator invitation.
  let { error }: { error: AuthError | null } = await service.auth.admin.inviteUserByEmail(email, {
    data: { signup: true },
  })
  // An account may still lack a password, for example after a used link. Recovery gives its owner a way in.
  if (error?.code === 'email_exists') ({ error } = await service.auth.resetPasswordForEmail(email))
  // Answering alike on the email limit keeps the answer independent of whether the account exists.
  return error && error.code !== 'over_email_send_rate_limit' ? failure(method, error) : ok(null)
}
