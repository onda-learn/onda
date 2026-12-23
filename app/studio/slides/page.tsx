import { MayChat } from '@/features/companion/components/may-chat'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf } from '../screens'
import { SlidesMock } from './_components/slides-mock'
import { lesson, slides, START } from './_data/slides'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('slides'), (await searchParams).state)
  const may = cardFor('slides', state, 'title')
  return (
    <ScreenShell exitHref="/studio/lessons">
      <SlidesMock
        key={state}
        lesson={lesson}
        slides={slides}
        start={START[state] ?? 0}
        saveFailed={state === 'save-failed'}
        companion={may && <MayChat key={state} {...may} />}
      />
    </ScreenShell>
  )
}
