import { QuizView } from '@/features/learning/components/quiz-view'
import { ReviewEmptyView } from '@/features/learning/components/review-empty-view'
import { ReviewListView } from '@/features/learning/components/review-list-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { earlier, review, reviewLessons } from './_data/review'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('review'), (await searchParams).state)
  return (
    <ScreenShell exitHref="/studio/lessons">
      {state === 'empty' && <ReviewEmptyView lessonsHref="/studio/lessons" />}
      {state === 'list' && <ReviewListView lessons={reviewLessons} lessonsHref="/studio/lessons" />}
      {(state === 'question' || state === 'earlier') && (
        <QuizView
          key={state}
          quiz={review}
          mode="review"
          phase={state === 'earlier' ? 'earlier' : 'question'}
          selectedIndex={state === 'earlier' ? earlier.index : null}
          earlier={earlier}
          canReveal
          replayHref="/studio/video"
          nextHref="/studio/lessons"
        />
      )}
    </ScreenShell>
  )
}
