import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { Unavailable } from '@/features/access/components/unavailable'
import { currentMember } from '@/features/access/services/current-member'

type Member = Extract<Awaited<ReturnType<typeof currentMember>>, { success: true }>['data']

// Every protected page checks the member itself: a layout does not re-run on client navigation.
// A member with no display name goes to first run. An Auth outage keeps the session (AD-10).
// `back` names the page that sign-in returns to. It is a name, not a path, so no link can send a member elsewhere.
export async function memberPage(
  render: (member: Member) => ReactNode | Promise<ReactNode>,
  back?: 'pair',
): Promise<ReactNode> {
  const result = await currentMember()
  if (result.success) {
    if (result.data.profile.display_name === null) redirect('/set-password')
    return await render(result.data)
  }
  if (result.error === 'unauthenticated') redirect(back === 'pair' ? '/sign-in?next=pair' : '/sign-in')
  if (result.error === 'forbidden') redirect('/access-lost')
  return <Unavailable />
}
