import { MayCorner } from '@/features/companion/components/may-control'
import { MockHomeMay } from '../_lib/mock-home-may'
import { MyOceanView } from '@/features/ocean/components/my-ocean-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { oceans, onDay } from './_data/oceans'

export default async function Page({ searchParams }: StudioProps) {
  const { state: raw, day } = await searchParams
  const state = pickState(statesOf('ocean'), raw)
  return (
    <ScreenShell nav={{ current: 'home', base: '/studio' }} width="wide">
      {/* With a model configured, Mây's control sits above the screen. */}
      {state === 'may' && (
        <MayCorner>
          <MockHomeMay returnTo="ocean" />
        </MayCorner>
      )}
      <MyOceanView
        view={onDay(state === 'new-coral' || state === 'may' ? oceans.small : oceans[state], day)}
        homeHref="/studio/home"
        avatar="turtle"
        displayName="Lan"
        growLessonId={state === 'new-coral' ? 'lesson-3' : undefined}
      />
    </ScreenShell>
  )
}
