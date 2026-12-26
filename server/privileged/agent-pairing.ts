import { createHash, randomBytes, randomInt } from 'node:crypto'
import {
  createClient,
  isAuthApiError,
  isAuthSessionMissingError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'
import { supabaseSettings } from '@/server/settings/supabase'
import type { Database } from '@/server/supabase/database.types'

// Connects a member's own tool (ADR-0049). Nothing here logs a token, a code or a secret.

export type PairingAnswer = 'check' | 'confirm' | 'decline'
export type ToolSession = { accessToken: string; refreshToken: string; expiresAt: string; endsAt: string }
type Service = SupabaseClient<Database>

// Without vowels a code never spells a word. A Vietnamese Telex keyboard rewrites w and dd.
const LETTERS = 'BCFGHJKLMNPQRSTVXZ'
const SESSION_DAYS = 30
// Only these mean the sign-in is gone. The tool deletes it on `unauthenticated`, so an outage must not answer that.
const SIGN_IN_GONE = new Set([
  'refresh_token_not_found',
  'refresh_token_already_used',
  'session_not_found',
  'session_expired',
  'user_not_found',
  'user_banned',
  'validation_failed',
])

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

// A client that signs in or refreshes keeps that session, so each call gets its own and the service client stays clean.
function freshClient() {
  const { url, publishableKey } = supabaseSettings()
  return createClient<Database>(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`agent pairing ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

export async function startPairing(service: Service, address: string, device?: string) {
  const secret = randomBytes(32).toString('base64url')
  // A code collides about never, so a second miss means something else is wrong.
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
    const { data, error } = await service.rpc('start_agent_pairing', {
      p_code: code,
      p_secret_hash: sha256(secret),
      p_address_hash: sha256(address),
      p_device: device,
    })
    if (error) return failure('start', error)
    if (data === 'address_full') {
      const message = 'This address started too many pairings. Try again in an hour.'
      return fail('daily_limit', [{ field: 'address', message }])
    }
    if (data === 'full') {
      const message = 'This Onda started too many pairings in the last hour. Try again in an hour.'
      return fail('daily_limit', [{ field: 'installation', message }])
    }
    if (data === 'ok') {
      return ok({
        code: `${code.slice(0, 4)}-${code.slice(4)}`,
        secret,
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
        path: '/pair',
        pollSeconds: 3,
      })
    }
  }
  return fail('unavailable')
}

export async function answerPairing(
  service: Service,
  memberId: string,
  code: string,
  answer: PairingAnswer,
): Promise<Result<{ status: 'waiting' | 'confirmed' | 'declined'; device: string | null }>> {
  const letters = code.toUpperCase().replace(/[^A-Z]/g, '')
  // An incomplete entry is no guess, so it counts as no wrong entry.
  if (letters.length !== 8) return fail('not_found')
  const { data, error } = await service.rpc('answer_agent_pairing', {
    p_member: memberId,
    p_code: letters,
    p_answer: answer,
  })
  if (error) return failure('answer', error)
  if (data === 'refused') return fail('not_found')
  if (data === 'inactive') return fail('forbidden')
  if (data !== 'waiting') return ok({ status: data as 'confirmed' | 'declined', device: null })
  // The member sees which machine asks before they answer. The name is never logged.
  const row = await service.from('agent_pairings').select('device').eq('code', letters).maybeSingle()
  if (row.error) return failure('device', row.error)
  return ok({ status: data, device: row.data?.device ?? null })
}

async function isActive(service: Service, memberId: string): Promise<Result<null>> {
  const { data, error } = await service
    .from('members')
    .select('id')
    .eq('id', memberId)
    .eq('status', 'active')
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) return failure('member', error)
  return data ? ok(null) : fail('forbidden')
}

// Moves the session's end, or gives it its first one. False when a renewal meets a session that has no end.
async function withEnd(service: Service, session: Session, first: boolean): Promise<Result<ToolSession>> {
  const claims = await freshClient().auth.getClaims(session.access_token)
  if (claims.error || !claims.data) return failure('claims', claims.error ?? { message: 'no claims' })
  const endsAt = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString()
  const { data, error } = await service.rpc('set_agent_session_end', {
    p_session: claims.data.claims.session_id,
    p_end: endsAt,
    p_first: first,
  })
  if (error) return failure('end', error)
  if (!data) return fail('unauthenticated')
  return ok({
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: new Date(session.expires_at! * 1000).toISOString(),
    endsAt,
  })
}

// The steps after the claim.
async function signIn(service: Service, memberId: string): Promise<Result<ToolSession>> {
  // The sign-in service knows nothing of suspension, so this check comes first.
  const active = await isActive(service, memberId)
  if (!active.success) return active
  const user = await service.auth.admin.getUserById(memberId)
  if (user.error) return failure('user', user.error)
  // Creating a link sends no email. A second link cancels the first, so it is verified at once.
  const link = await service.auth.admin.generateLink({ type: 'magiclink', email: user.data.user.email! })
  if (link.error) return failure('link', link.error)
  const verified = await freshClient().auth.verifyOtp({
    token_hash: link.data.properties.hashed_token,
    type: 'magiclink',
  })
  if (verified.error || !verified.data.session) return failure('verify', verified.error ?? { message: 'no session' })
  const session = await withEnd(service, verified.data.session, true)
  // No session stays without an end.
  if (!session.success) await endSession(service, verified.data.session.access_token)
  return session
}

export async function collectPairing(
  service: Service,
  secret: string,
): Promise<Result<{ status: 'waiting' | 'declined' } | { status: 'connected'; session: ToolSession }>> {
  const secretHash = sha256(secret)
  const claim = await service.rpc('claim_agent_pairing', { p_secret_hash: secretHash })
  if (claim.error) return failure('claim', claim.error)
  const row = claim.data[0]
  if (!row) return fail('not_found')
  if (row.status !== 'confirmed') return ok({ status: row.status as 'waiting' | 'declined' })
  const session = await signIn(service, row.member_id)
  if (session.success) return ok({ status: 'connected', session: session.data })
  // An outage must not spend the pairing: the next poll tries again.
  if (session.error === 'unavailable') {
    const { error } = await service
      .from('agent_pairings')
      .update({ status: 'confirmed', updated_at: new Date().toISOString() })
      .eq('secret_hash', secretHash)
      .eq('status', 'used')
    if (error) failure('release', error)
  }
  return session
}

export async function renewSession(service: Service, refreshToken: string): Promise<Result<{ session: ToolSession }>> {
  const { data, error } = await freshClient().auth.refreshSession({ refresh_token: refreshToken })
  if (isAuthApiError(error) && SIGN_IN_GONE.has(error.code ?? '')) return fail('unauthenticated')
  if (error || !data.session) return failure('refresh', error ?? { message: 'no session' })
  const active = await isActive(service, data.session.user.id)
  if (!active.success) return fail(active.error === 'forbidden' ? 'unauthenticated' : 'unavailable')
  const session = await withEnd(service, data.session, false)
  return session.success ? ok({ session: session.data }) : session
}

// Ends the session of this token and no other one of the member.
export async function endSession(service: Service, accessToken: string): Promise<Result<Record<string, never>>> {
  const { error } = await service.auth.admin.signOut(accessToken, 'local')
  return error && !isAuthSessionMissingError(error) ? failure('end session', error) : ok({})
}
