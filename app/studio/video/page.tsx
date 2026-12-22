import { MayChat } from '@/features/companion/components/may-chat'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf } from '../screens'
import { lesson } from './_data/lesson'

// The card states show the lesson ready, with Mây's card over it.
const isCard = (state: string): state is `card${string}` => state.startsWith('card')

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('video'), (await searchParams).state)
  const may = cardFor('video', state, 'ready')
  return (
    <ScreenShell exitHref="/studio/lessons" width="media">
      <LessonVideoView
        lesson={lesson}
        state={isCard(state) || state === 'from-review' ? 'ready' : state}
        reviewHref={state === 'from-review' ? '/studio/daily-review' : undefined}
        quizHref="/studio/quiz"
        playNextHref="/studio/video"
        companion={may && <MayChat key={state} {...may} />}
      />
    </ScreenShell>
  )
}
