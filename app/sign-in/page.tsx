import { redirect } from 'next/navigation'
import { SignInScreen } from '@/features/access/components/sign-in-screen'
import { currentMember } from '@/features/access/services/current-member'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { signInMethod } from '@/server/settings/sign-in-method'

export default async function Page() {
  const member = await currentMember()
  if (member.success) redirect(member.data.profile.display_name === null ? '/set-password' : '/')
  return (
    <ScreenShell>
      <SignInScreen method={signInMethod()} />
    </ScreenShell>
  )
}
