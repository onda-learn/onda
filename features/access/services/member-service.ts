import { isAuthRetryableFetchError, type AuthError, type SupabaseClient } from '@supabase/supabase-js'
import type { AvatarId } from '@/features/shared/avatars'
import type {
  CodeInput,
  CodeRequestInput,
  NameInput,
  NamesInput,
  PasswordInput,
  SignInInput,
} from '@/features/access/schemas'
import type { Locale } from '@/server/i18n/resolve-locale'
import { fail, ok, type ErrorCode, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>
export type MemberProfile = Pick<
  Database['public']['Tables']['members']['Row'],
  'display_name' | 'nickname' | 'locale' | 'avatar'
>

const CHECK_VIOLATION = '23514'

// The raw error stays in the server log. The caller gets a registry code only.
function dbFailure(where: string, error: { code?: string; message: string }): Result<never> {
  if (error.code === CHECK_VIOLATION) return fail('invalid')
  console.error(`member-service ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

function authFailure(error: AuthError): ErrorCode {
  if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) return 'unavailable'
  if (error.code === 'same_password') return 'conflict'
  return error.status === 422 ? 'invalid' : 'unauthenticated'
}

// RLS lets a member read their own row only while active (ADR-0010, ADR-0017), so no row means no access.
export async function getMember(client: Client, memberId: string): Promise<Result<MemberProfile>> {
  const { data, error } = await client
    .from('members')
    .select('display_name, nickname, locale, avatar')
    .eq('id', memberId)
    .maybeSingle()
  if (error) return dbFailure('getMember', error)
  return data ? ok(data) : fail('forbidden')
}

async function updateOwnRow(
  client: Client,
  memberId: string,
  patch: Database['public']['Tables']['members']['Update'],
): Promise<Result<null>> {
  const { data, error } = await client.from('members').update(patch).eq('id', memberId).select('id')
  if (error) return dbFailure('updateOwnRow', error)
  return data.length > 0 ? ok(null) : fail('forbidden')
}

// The member check after any sign-in: no active member row means no access, and no session either.
async function admit(client: Client, userId: string): Promise<Result<{ needsSetup: boolean }>> {
  const member = await getMember(client, userId)
  if (!member.success) {
    await client.auth.signOut({ scope: 'local' })
    return member
  }
  return ok({ needsSetup: member.data.display_name === null })
}

// Wrong email and wrong password give the same code, so the form names neither field.
export async function signIn(
  client: Client,
  { email, password }: SignInInput,
): Promise<Result<{ needsSetup: boolean }>> {
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) {
    const code = authFailure(error)
    return fail(code === 'unavailable' ? code : 'unauthenticated')
  }
  return admit(client, data.user.id)
}

// Sends a code to a member's email. No account is created. An unknown email, a refusal and a too-early ask all read as
// sent, so the answer never tells whether the account exists. Only an Auth outage is told.
export async function requestCode(client: Client, { email }: CodeRequestInput): Promise<Result<null>> {
  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
  return error && authFailure(error) === 'unavailable' ? fail('unavailable') : ok(null)
}

// A wrong, used or expired code gives the one code 'unauthenticated'.
export async function verifyCode(client: Client, { email, code }: CodeInput): Promise<Result<{ needsSetup: boolean }>> {
  const { data, error } = await client.auth.verifyOtp({ email, token: code, type: 'email' })
  if (error || !data.user)
    return fail(error && authFailure(error) === 'unavailable' ? 'unavailable' : 'unauthenticated')
  return admit(client, data.user.id)
}

// Turns an invitation or recovery link into a session. A link that is invalid, used or expired gives 'invalid' and no session.
export async function confirmEmailLink(
  client: Client,
  { tokenHash, type }: { tokenHash: string; type: 'invite' | 'recovery' },
): Promise<Result<null>> {
  const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type })
  if (error || !data.user) return fail(error && authFailure(error) === 'unavailable' ? 'unavailable' : 'invalid')
  const member = await getMember(client, data.user.id)
  if (!member.success) {
    await client.auth.signOut({ scope: 'local' })
    return member
  }
  return ok(null)
}

// Recovery changes the password only: the members row, and so status and is_admin, is never written.
export async function setPassword(
  client: Client,
  memberId: string,
  { password }: PasswordInput,
): Promise<Result<null>> {
  const access = await getMember(client, memberId)
  if (!access.success) return access
  const { error } = await client.auth.updateUser({ password })
  return error ? fail(authFailure(error)) : ok(null)
}

export async function signOut(client: Client): Promise<Result<null>> {
  const { error } = await client.auth.signOut({ scope: 'local' })
  return error && authFailure(error) === 'unavailable' ? fail('unavailable') : ok(null)
}

// The password, when the installation uses one, goes first: the missing display name is the first-run signal, so it stays until the password is set.
// The name, nickname and avatar go in one row update, so the first-run signal never clears with part of the profile missing.
export async function completeFirstRun(
  client: Client,
  memberId: string,
  { displayName, nickname, avatar, password }: NameInput & { password?: string },
  visitorLocale?: Locale,
): Promise<Result<null>> {
  const access = await getMember(client, memberId)
  if (!access.success) return access
  if (password !== undefined) {
    const { error } = await client.auth.updateUser({ password })
    if (error) return fail(authFailure(error))
  }
  // The language chosen before first run follows the member; a saved one is never overwritten.
  const locale = access.data.locale === null ? visitorLocale : undefined
  return updateOwnRow(client, memberId, { display_name: displayName, nickname, avatar, ...(locale && { locale }) })
}

export const updateNames = (client: Client, memberId: string, { displayName, nickname }: NamesInput) =>
  updateOwnRow(client, memberId, { display_name: displayName, nickname })

export const saveLocale = (client: Client, memberId: string, locale: Locale) =>
  updateOwnRow(client, memberId, { locale })

export const saveAvatar = (client: Client, memberId: string, avatar: AvatarId) =>
  updateOwnRow(client, memberId, { avatar })
