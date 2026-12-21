import { QuizView } from '@/features/learning/components/quiz-view'
import { ReviewEmptyView } from '@/features/learning/components/review-empty-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { EARLIER_INDEX, review } from './_data/review'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('review'), (await searchParams).state)
  return (
    <ScreenShell exitHref="/studio/lessons">
      {state === 'empty' ? (
        <ReviewEmptyView lessonsHref="/studio/lessons" />
      ) : (
        <QuizView
          key={state}
          quiz={review}
          mode="review"
          phase={state === 'earlier' ? 'earlier' : 'question'}
          selectedIndex={state === 'earlier' ? EARLIER_INDEX : null}
          replayHref="/studio/video"
          nextHref="/studio/lessons"
        />
      )}
    </ScreenShell>
  )
}
