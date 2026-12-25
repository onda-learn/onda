import { AccessLostView } from '@/features/access/components/access-lost-view'
import { SignOutOnMount } from '@/features/access/components/sign-out-on-mount'
import { ScreenShell } from '@/features/shared/components/screen-shell'

// Public on purpose: the member has lost access, and this page ends their session.
export default function Page() {
  return (
    <ScreenShell>
      <SignOutOnMount />
      <AccessLostView lost="account" backHref="/sign-in" />
    </ScreenShell>
  )
}
