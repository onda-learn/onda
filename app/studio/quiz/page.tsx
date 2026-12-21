import { QuizView, type QuizPhase } from '@/features/learning/components/quiz-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { CORRECT_INDEX, quiz, WRONG_INDEX } from './_data/quiz'

const PHASE: Record<StateOf<'quiz'>, { phase: QuizPhase; selected: number | null }> = {
  question: { phase: 'question', selected: null },
  checking: { phase: 'checking', selected: WRONG_INDEX },
  wrong: { phase: 'wrong', selected: WRONG_INDEX },
  correct: { phase: 'correct', selected: CORRECT_INDEX },
  offline: { phase: 'offline', selected: CORRECT_INDEX },
  'save-failed': { phase: 'save-failed', selected: CORRECT_INDEX },
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('quiz'), (await searchParams).state)
  const { phase, selected } = PHASE[state]
  return (
    <ScreenShell exitHref="/studio/lessons">
      <QuizView key={state} quiz={quiz} phase={phase} selectedIndex={selected} replayHref="/studio/video" nextHref="/studio/summary" />
    </ScreenShell>
  )
}
