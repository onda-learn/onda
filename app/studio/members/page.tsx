import { MemberList } from '@/features/ocean/components/member-list'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { members } from './_data/members'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('members'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'members', base: '/studio' }}>
      <MemberList members={state === 'error' ? null : members[state]} retryHref="/studio/members" />
    </ScreenShell>
  )
}
