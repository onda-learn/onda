import { memberPage } from '@/features/access/components/member-page'
import { ProfileForm } from '@/features/access/components/profile-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default function Page() {
  return memberPage(({ profile }) => (
    <ScreenShell exitHref="/lessons">
      <ProfileForm displayName={profile.display_name ?? ''} nickname={profile.nickname} />
    </ScreenShell>
  ))
}
