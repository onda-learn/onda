import { redirect } from 'next/navigation'
import { Unavailable } from '@/features/access/components/unavailable'
import { ExpiredLinkScreen, SetPasswordScreen } from '@/features/access/components/set-password-screen'
import { currentMember } from '@/features/access/services/current-member'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { isSignUpOpen } from '@/server/privileged/signup-server'
import { signInMethod } from '@/server/settings/sign-in-method'

export default async function Page({ searchParams }: { searchParams: Promise<{ link?: string; type?: string }> }) {
  const { link, type } = await searchParams
  // The callback sends a link that failed here, with no session behind it.
  if (link === 'invalid') {
    const signUpHref = (await isSignUpOpen()) ? '/sign-up' : undefined
    return (
      <ScreenShell>
        <ExpiredLinkScreen signUpHref={signUpHref} />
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
  // With a code sign-in there is no password to set, so a named member goes home from any link.
  const nameOnly = signInMethod() === 'otp'
  const recovery = member.data.profile.display_name !== null
  if (recovery && (nameOnly || type !== 'recovery')) redirect('/')
  return (
    <ScreenShell>
      <SetPasswordScreen recovery={recovery} nameOnly={nameOnly} languageChoice={member.data.profile.locale === null} />
    </ScreenShell>
  )
}
