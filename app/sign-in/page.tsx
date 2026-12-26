import { redirect } from 'next/navigation'
import { SignInScreen } from '@/features/access/components/sign-in-screen'
import { currentMember } from '@/features/access/services/current-member'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { isSignUpOpen } from '@/server/privileged/signup-server'
import { signInMethod } from '@/server/settings/sign-in-method'

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  // Only a known name picks the destination; anything else goes home.
  const destination = (await searchParams).next === 'pair' ? '/pair' : '/'
  const member = await currentMember()
  if (member.success) redirect(member.data.profile.display_name === null ? '/set-password' : destination)
  const signUpHref = (await isSignUpOpen()) ? '/sign-up' : undefined
  return (
    <ScreenShell>
      <SignInScreen method={signInMethod()} signUpHref={signUpHref} destination={destination} />
    </ScreenShell>
  )
}
