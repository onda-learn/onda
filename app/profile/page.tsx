import { MayEntry } from '@/features/companion/components/may-entry'
import { memberPage } from '@/features/access/components/member-page'
import { ProfileScreen } from '@/features/access/components/profile-screen'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default function Page() {
  return memberPage(({ profile }) => (
    <ScreenShell nav={{ current: 'me' }}>
      <MayEntry from="profile" />
      <ProfileScreen displayName={profile.display_name ?? ''} nickname={profile.nickname} avatar={profile.avatar} />
    </ScreenShell>
  ))
}
