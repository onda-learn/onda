import {
  ReviewCardView,
  ReviewDoneView,
  ReviewQuestionView,
  type QuestionPhase,
} from '@/features/learning/components/review-session-views'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { flashcard, question } from './_data/items'

const QUESTION: Partial<
  Record<StateOf<'daily-review'>, { phase: QuestionPhase; selected: number | null; last?: boolean }>
> = {
  question: { phase: 'question', selected: null },
  checking: { phase: 'checking', selected: 0 },
  wrong: { phase: 'wrong', selected: 0 },
  'wrong-last': { phase: 'wrong', selected: 0, last: true },
  correct: { phase: 'correct', selected: 1 },
  rating: { phase: 'rating', selected: 1 },
  offline: { phase: 'offline', selected: 1 },
  'rate-failed': { phase: 'rate-failed', selected: 1 },
}

// One item of the session at a time, in each state the learner sees. The session itself runs the same views.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('daily-review'), (await searchParams).state)
  const q = QUESTION[state]
  return (
    <ScreenShell exitHref="/studio/lessons">
      {q && (
        <ReviewQuestionView
          key={state}
          prompt={question.prompt}
          choices={question.choices}
          phase={q.phase}
          selectedIndex={q.selected}
          feedback={q.phase === 'wrong' ? question.wrongFeedback : question.rightFeedback}
          replayHref="/studio/video?state=from-review"
          isLast={q.last ?? false}
        />
      )}
      {(state === 'card' || state === 'card-back' || state === 'card-saving' || state === 'card-failed') && (
        <ReviewCardView
          key={state}
          front={flashcard.front}
          back={flashcard.back}
          turned={state !== 'card'}
          busy={state === 'card-saving'}
          failed={state === 'card-failed'}
        />
      )}
      {(state === 'done' || state === 'done-star') && (
        <ReviewDoneView lessonsHref="/studio/lessons" starEarned={state === 'done-star'} />
      )}
    </ScreenShell>
  )
}
