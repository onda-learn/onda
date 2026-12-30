import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { MockExplore } from './mock-explore'

// Explore: every course the member can read, as cover cards. `no-match` starts with a search nothing matches.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('explore'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'explore', base: '/studio' }} width="wide">
      <MockExplore key={state} state={state} />
    </ScreenShell>
  )
}
