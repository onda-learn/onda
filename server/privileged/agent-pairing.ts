import { createHash, randomBytes, randomInt } from 'node:crypto'
import { createClient, isAuthRetryableFetchError, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { fail, ok, type Result } from '@/server/result'
import { supabaseSettings } from '@/server/settings/supabase'
import type { Database } from '@/server/supabase/database.types'

// Connects a member's own tool (ADR-0049). Nothing here logs a token, a code or a secret.

export type PairingAnswer = 'check' | 'confirm' | 'decline'
export type ToolSession = { accessToken: string; refreshToken: string; expiresAt: string; endsAt: string }
type Service = SupabaseClient<Database>

// Without vowels a code never spells a word.
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'
const SESSION_DAYS = 30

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

export async function startPairing(service: Service, address: string) {
  const secret = randomBytes(32).toString('base64url')
  // A code collides about never, so a second miss means something else is wrong.
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
    const { data, error } = await service.rpc('start_agent_pairing', {
      p_code: code,
      p_secret_hash: sha256(secret),
      p_address_hash: sha256(address),
    })
    if (error) return failure('start', error)
    if (data === 'address_full') {
      const message = 'This address started too many pairings. Try again in an hour.'
      return fail('daily_limit', [{ field: 'address', message }])
    }
    if (data === 'full') return fail('unavailable')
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
): Promise<Result<{ status: 'waiting' | 'confirmed' | 'declined' }>> {
  const { data, error } = await service.rpc('answer_agent_pairing', {
    p_member: memberId,
    p_code: code.toUpperCase().replace(/[^A-Z]/g, ''),
    p_answer: answer,
  })
  if (error) return failure('answer', error)
  if (data === 'refused') return fail('not_found')
  if (data === 'inactive') return fail('forbidden')
  return ok({ status: data as 'waiting' | 'confirmed' | 'declined' })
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

export async function collectPairing(
  service: Service,
  secret: string,
): Promise<Result<{ status: 'waiting' | 'declined' } | { status: 'connected'; session: ToolSession }>> {
  const claim = await service.rpc('claim_agent_pairing', { p_secret_hash: sha256(secret) })
  if (claim.error) return failure('claim', claim.error)
  const row = claim.data[0]
  if (!row) return fail('not_found')
  if (row.status !== 'confirmed') return ok({ status: row.status as 'waiting' | 'declined' })
  // The sign-in service knows nothing of suspension, so this check comes first.
  const active = await isActive(service, row.member_id)
  if (!active.success) return active
  const user = await service.auth.admin.getUserById(row.member_id)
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
  return session.success ? ok({ status: 'connected', session: session.data }) : session
}

export async function renewSession(service: Service, refreshToken: string): Promise<Result<{ session: ToolSession }>> {
  const { data, error } = await freshClient().auth.refreshSession({ refresh_token: refreshToken })
  if (error) return isAuthRetryableFetchError(error) ? failure('refresh', error) : fail('unauthenticated')
  if (!data.session) return fail('unauthenticated')
  const active = await isActive(service, data.session.user.id)
  if (!active.success) return fail(active.error === 'forbidden' ? 'unauthenticated' : 'unavailable')
  const session = await withEnd(service, data.session, false)
  return session.success ? ok({ session: session.data }) : session
}

// Ends the session of this token and no other one of the member.
export async function endSession(service: Service, accessToken: string): Promise<Result<Record<string, never>>> {
  const { error } = await service.auth.admin.signOut(accessToken, 'local')
  return error ? failure('end session', error) : ok({})
}
