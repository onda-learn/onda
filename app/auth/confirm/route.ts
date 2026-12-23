import { NextResponse, type NextRequest } from 'next/server'
import { emailLinkSchema } from '@/features/access/schemas'
import { confirmEmailLink } from '@/features/access/services/member-service'
import { createMemberClient } from '@/server/supabase/member-client'

// The target of the invitation and recovery emails. It is a Route Handler because a link opens a plain GET.
export async function GET(request: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url))
  const link = emailLinkSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!link.success) return to('/set-password?link=invalid')
  const result = await confirmEmailLink(await createMemberClient(), {
    tokenHash: link.data.token_hash,
    type: link.data.type,
  })
  if (result.success) return to(link.data.type === 'recovery' ? '/set-password?type=recovery' : '/set-password')
  // An Auth outage reads as a bad link too: the member asks for a fresh email either way.
  return to(result.error === 'forbidden' ? '/access-lost' : '/set-password?link=invalid')
}
