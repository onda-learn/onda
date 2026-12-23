import { ActivityProgress } from '@/features/learning/components/activity-progress'
import { MayChat } from '@/features/companion/components/may-chat'
import { QuizView } from '@/features/learning/components/quiz-view'
import type { QuizPhase } from '@/features/learning/quiz-state'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { cardFor } from '../may/_data/may'
import { CORRECT_INDEX, correctFeedback, quiz, WRONG_INDEX, wrongFeedback } from './_data/quiz'

const PHASE: Record<StateOf<'quiz'>, { phase: QuizPhase; selected: number | null; feedback?: string }> = {
  question: { phase: 'question', selected: null },
  card: { phase: 'question', selected: null },
  hint: { phase: 'question', selected: null },
  'hint-last': { phase: 'question', selected: null },
  checking: { phase: 'checking', selected: WRONG_INDEX },
  wrong: { phase: 'wrong', selected: WRONG_INDEX, feedback: wrongFeedback },
  correct: { phase: 'correct', selected: CORRECT_INDEX, feedback: correctFeedback },
  offline: { phase: 'offline', selected: CORRECT_INDEX },
  'save-failed': { phase: 'save-failed', selected: CORRECT_INDEX, feedback: correctFeedback },
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('quiz'), (await searchParams).state)
  const { phase, selected, feedback } = PHASE[state]
  const may = cardFor('quiz', state, 'question')
  return (
    <ScreenShell exitHref="/studio/lessons">
      <ActivityProgress current={2} total={4} />
      <QuizView
        key={state}
        quiz={quiz}
        phase={phase}
        selectedIndex={selected}
        feedback={feedback}
        replayHref="/studio/video"
        nextHref="/studio/summary"
        companion={may && <MayChat key={state} {...may} />}
      />
    </ScreenShell>
  )
}
