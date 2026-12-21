import 'server-only'
import { verifySession } from '@/server/auth/verified-session'
import { createMemberClient } from '@/server/supabase/member-client'

// The signed-in member's saved language, or null. Any failure falls through to the browser language:
// a page must still render when Auth or the database is down.
export async function savedLocale(): Promise<string | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null
  try {
    const client = await createMemberClient()
    const session = await verifySession(client.auth)
    if (!session.success) return null
    const { data } = await client.from('members').select('locale').eq('id', session.data.memberId).maybeSingle()
    return data?.locale ?? null
  } catch {
    return null
  }
}
