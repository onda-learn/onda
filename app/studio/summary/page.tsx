import { MayChat } from '@/features/companion/components/may-chat'
import { LessonSummary } from '@/features/learning/components/lesson-summary'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf } from '../screens'
import { rewards, summary } from './_data/summary'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('summary'), (await searchParams).state)
  const may = cardFor('summary', state, 'complete')
  return (
    <ScreenShell exitHref="/studio/lessons">
      <LessonSummary
        summary={summary}
        homeHref="/studio/home"
        reviewHref="/studio/review"
        oceanHref="/studio/ocean"
        mapHref="/studio/course-map"
        rewards={rewards[state === 'card' || state === 'role-play' ? 'complete' : state]}
        companion={may && <MayChat key={state} {...may} />}
      />
    </ScreenShell>
  )
}
