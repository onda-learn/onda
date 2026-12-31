import { MayChat } from '@/features/companion/components/may-chat'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'
import { LessonFrame } from '../_lib/lesson-frame'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf } from '../screens'
import { StudioCaptions } from './_components/studio-captions'
import { lesson } from './_data/lesson'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('video'), (await searchParams).state)
  const may = cardFor('video', state, 'ready')
  return (
    <LessonFrame kind="video" state={state}>
      <LessonVideoView
        lesson={lesson}
        state={
          state === 'loading' || state === 'error' || state === 'save-failed' || state === 'ended' ? state : 'ready'
        }
        reviewHref={state === 'from-review' ? '/studio/daily-review' : undefined}
        quizHref={state === 'no-quiz-video-left' ? undefined : '/studio/quiz'}
        quizDone={state === 'left' || state === 'watched'}
        watched={state === 'watched' || state === 'no-quiz-video-left'}
        left={state === 'no-quiz-video-left' ? { kind: 'video', here: false } : undefined}
        playNextHref={state === 'watched' || state === 'no-quiz-video-left' ? '/studio/summary' : '/studio/quiz'}
        captions={state === 'captions' ? <StudioCaptions /> : undefined}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}
