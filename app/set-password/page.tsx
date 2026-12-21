import { redirect } from 'next/navigation'
import { Unavailable } from '@/features/access/components/member-page'
import { SetPasswordForm } from '@/features/access/components/set-password-form'
import { SetPasswordScreen } from '@/features/access/components/set-password-screen'
import { currentMember } from '@/features/access/services/current-member'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default async function Page({ searchParams }: { searchParams: Promise<{ link?: string; type?: string }> }) {
  const { link, type } = await searchParams
  // The callback sends a link that failed here, with no session behind it.
  if (link === 'invalid') {
    return (
      <ScreenShell>
        <SetPasswordForm status="expired-link" />
      </ScreenShell>
    )
  }
  const member = await currentMember()
  if (!member.success) {
    if (member.error === 'unauthenticated') redirect('/sign-in')
    if (member.error === 'forbidden') redirect('/access-lost')
    return <Unavailable />
  }
  // A named member comes here only from a recovery link, and then sets a password without a name.
  const recovery = member.data.profile.display_name !== null
  if (recovery && type !== 'recovery') redirect('/lessons')
  return (
    <ScreenShell>
      <SetPasswordScreen recovery={recovery} />
    </ScreenShell>
  )
}
