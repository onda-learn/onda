import { redirect } from 'next/navigation'
import { Unavailable } from '@/features/access/components/member-page'
import { SetPasswordScreen } from '@/features/access/components/set-password-screen'
import { currentMember } from '@/features/access/services/current-member'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default async function Page() {
  const member = await currentMember()
  if (!member.success) {
    if (member.error === 'unauthenticated') redirect('/sign-in')
    if (member.error === 'forbidden') redirect('/access-lost')
    return <Unavailable />
  }
  if (member.data.profile.display_name !== null) redirect('/lessons')
  return (
    <ScreenShell>
      <SetPasswordScreen />
    </ScreenShell>
  )
}
