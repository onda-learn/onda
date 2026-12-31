import { MemberNotFound, VisitOceanView, VisitorTreasures } from '@/features/ocean/components/visit-ocean-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { visits } from './_data/visits'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('member-ocean'), (await searchParams).state)
  if (state === 'not-found') {
    return (
      <ScreenShell nav={{ current: 'members', base: '/studio' }}>
        <MemberNotFound backHref="/studio/members" />
      </ScreenShell>
    )
  }
  const visit = visits[state]
  return (
    <ScreenShell nav={{ current: 'members', base: '/studio' }} width="wide">
      <VisitOceanView
        name={visit.name}
        avatar={visit.avatar}
        pieces={visit.pieces}
        visitorKey="studio|100"
        treasures={visit.treasures}
        collection={<VisitorTreasures items={visit.treasures} retryHref="/studio/member-ocean" />}
        backHref="/studio/members"
      />
    </ScreenShell>
  )
}
