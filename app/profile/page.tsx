import { MayEntry } from '@/features/companion/components/may-entry'
import { memberPage } from '@/features/access/components/member-page'
import { ProfileScreen } from '@/features/access/components/profile-screen'
import { removeAllMayMemoryAction, removeMayMemoryAction } from '@/features/companion/actions/may-memory-mutation-actions'
import { MayMemory } from '@/features/companion/components/may-memory'
import { mayMemoryForProfile } from '@/features/companion/services/may-memory'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default function Page() {
  return memberPage(async ({ client, memberId, profile }) => {
    // With no model configured, or a failed read, the section stays out.
    const memory = await mayMemoryForProfile(client, memberId)
    return (
      <ScreenShell nav={{ current: 'me' }}>
        <MayEntry from="profile" />
        <ProfileScreen displayName={profile.display_name ?? ''} nickname={profile.nickname} avatar={profile.avatar}>
          {memory && <MayMemory initial={memory} remove={removeMayMemoryAction} removeAll={removeAllMayMemoryAction} />}
        </ProfileScreen>
      </ScreenShell>
    )
  })
}
