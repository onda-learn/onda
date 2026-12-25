import { MayCorner } from '@/features/companion/components/may-control'
import { MockHomeMay } from '../_lib/mock-home-may'
import { QuizView } from '@/features/learning/components/quiz-view'
import { ReviewEmptyView } from '@/features/learning/components/review-empty-view'
import { ReviewNotAnsweredView } from '@/features/learning/components/review-not-answered-view'
import { ReviewListView } from '@/features/learning/components/review-list-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { checkedFeedback, earlier, review, reviewLessons } from './_data/review'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('review'), (await searchParams).state)
  return (
    // The bar shows on the review list, never inside a question (E06-REQ-10.1).
    <ScreenShell
      {...(state === 'empty' || state === 'list' || state === 'due' || state === 'may'
        ? { nav: { current: 'review' as const, base: '/studio' } }
        : { exitHref: '/studio/lessons' })}
    >
      {state === 'may' && (
        <MayCorner>
          <MockHomeMay returnTo="review" />
        </MayCorner>
      )}
      {state === 'empty' && <ReviewEmptyView lessonsHref="/studio/lessons" />}
      {(state === 'list' || state === 'due' || state === 'may') && (
        <ReviewListView
          lessons={reviewLessons}
          lessonsHref="/studio/lessons"
          dailyHref={state === 'due' || state === 'may' ? '/studio/daily-review' : undefined}
        />
      )}
      {state === 'not-answered' && <ReviewNotAnsweredView lessonHref="/studio/video" />}
      {(state === 'question' || state === 'earlier' || state === 'checked') && (
        <QuizView
          key={state}
          quiz={review}
          mode="review"
          phase={state === 'earlier' ? 'earlier' : state === 'checked' ? 'correct' : 'question'}
          selectedIndex={state === 'earlier' ? earlier.index : state === 'checked' ? 1 : null}
          feedback={state === 'checked' ? checkedFeedback : undefined}
          earlierRevealed={state === 'checked'}
          earlier={earlier}
          canReveal
          replayHref="/studio/video"
          nextHref="/studio/review?state=list"
        />
      )}
    </ScreenShell>
  )
}
