import { MyOceanView } from '@/features/ocean/components/my-ocean-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { oceans } from './_data/oceans'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('ocean'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'home', base: '/studio' }}>
      <MyOceanView
        view={state === 'new-coral' ? oceans.small : oceans[state]}
        homeHref="/studio/home"
        avatar="turtle"
        displayName="Lan"
        growLessonId={state === 'new-coral' ? 'lesson-3' : undefined}
      />
    </ScreenShell>
  )
}
