import { ExploreView } from '@/features/learning/components/explore-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { few, many } from './_data/courses'

// Explore: every course the member can read, as cover cards. `no-match` starts with a search nothing matches.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('explore'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'explore', base: '/studio' }} width="wide">
      <ExploreView
        courses={state === 'none' ? [] : state === 'few' ? few : many}
        initialQuery={state === 'no-match' ? 'zzz' : ''}
      />
    </ScreenShell>
  )
}
