import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import pkg from '@/package.json'
import { requireActiveMember } from '@/server/auth/active-member'
import { verifySession } from '@/server/auth/verified-session'
import { fail, ok, type Result } from '@/server/result'
import { supabaseSettings } from '@/server/settings/supabase'
import type { Database } from '@/server/supabase/database.types'

export type ApiMember = { client: SupabaseClient<Database>; memberId: string; accessToken: string }

// The token is the only credential. A cookie would let a web page call the API with the member's browser session.
export async function memberFromRequest(request: Request): Promise<Result<ApiMember>> {
  const accessToken = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!accessToken) return fail('unauthenticated')
  const { url, publishableKey } = supabaseSettings()
  const client = createClient<Database>(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const verified = await verifySession({ getClaims: () => client.auth.getClaims(accessToken) })
  if (!verified.success) return verified
  const { memberId } = verified.data
  const active = await requireActiveMember(client, memberId)
  // A suspended or removed member has no access at all, so the tool drops its sign-in.
  if (!active.success) return fail(active.error === 'forbidden' ? 'unauthenticated' : active.error)
  return ok({ client, memberId, accessToken })
}

export async function describeSession({ client, memberId }: ApiMember) {
  const { data, error } = await client
    .from('members')
    .select('display_name, nickname, is_admin')
    .eq('id', memberId)
    .single()
  if (error) {
    console.error(`describeSession: ${error.code}: ${error.message}`)
    return fail('unavailable')
  }
  return ok({
    member: {
      id: memberId,
      name: data.display_name ?? data.nickname ?? '',
      role: data.is_admin ? 'admin' : 'member',
    },
    version: pkg.version,
  })
}
