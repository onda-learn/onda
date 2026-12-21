import 'server-only'
import { cache } from 'react'
import { getMember } from '@/features/access/services/member-service'
import { verifySession } from '@/server/auth/verified-session'
import { ok } from '@/server/result'
import { createMemberClient } from '@/server/supabase/member-client'

// The verified session only. Actions call this first.
export async function requireSession() {
  const client = await createMemberClient()
  const session = await verifySession(client.auth)
  return session.success ? ok({ client, memberId: session.data.memberId }) : session
}

// The verified session plus a live read of the member's own row (AD-2). One read per request.
export const currentMember = cache(async () => {
  const session = await requireSession()
  if (!session.success) return session
  const profile = await getMember(session.data.client, session.data.memberId)
  if (!profile.success) return profile
  return ok({ ...session.data, profile: profile.data })
})
