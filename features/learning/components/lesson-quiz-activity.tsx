'use client'

import { useReducer, useState } from 'react'
import { useRouter } from 'next/navigation'
import { checkAnswerAction, completeActivityAction } from '@/features/learning/actions/learning-mutation-actions'
import { QuizView, type EarlierAnswer } from '@/features/learning/components/quiz-view'
import { newAttemptId } from '@/features/learning/new-attempt-id'
import { initialQuizState, quizReducer } from '@/features/learning/quiz-state'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import { fail, type Result } from '@/server/result'

type Props = {
  mode: 'practice' | 'review'
  questionId: string
  prompt: string
  choices: { id: string; text: string }[]
  questionIndex: number
  questionCount: number
  // Practice only: the Quiz whose progress a failed save retries.
  activityId?: string
  replayHref: string
  nextHref: string
  // A preview of a draft saves nothing.
  preview?: boolean
  // Review only: the member's last answer, shown behind a reveal.
  earlier?: EarlierAnswer
}

// Wraps a failed or lost request as a value, so a lost connection keeps the choice on screen (AD-10).
async function attempt<T>(call: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await call()
  } catch {
    return fail('unavailable')
  }
}

export function LessonQuizActivity({ mode, questionId, prompt, choices, questionIndex, questionCount, activityId, replayHref, nextHref, earlier: earlierNow, preview }: Props) {
  const router = useRouter()
  const leave = useLearningFailure()
  const [state, dispatch] = useReducer(quizReducer, initialQuizState)
  // Try again remounts the view so its local selection clears.
  const [round, setRound] = useState(0)
  const [revealed, setRevealed] = useState(false)
  // Check refreshes the page, and the newest attempt becomes the "earlier" one. Keep the answer from when the question opened.
  const [earlier] = useState(earlierNow)

  async function submit(attemptId: string, index: number) {
    const choice = choices[index]
    if (!choice) return
    const r = await attempt(() => checkAnswerAction({ attemptId, questionId, choiceId: choice.id }))
    if (r.success) {
      dispatch({ type: 'scored', ...r.data })
      router.refresh()
    } else if (!leave(r.error)) dispatch({ type: 'failed' })
  }

  async function retrySave() {
    if (!activityId) return
    const r = await attempt(() => completeActivityAction(activityId))
    if (r.success) {
      dispatch({ type: 'saved' })
      router.refresh()
    } else leave(r.error)
  }

  function onPrimary() {
    if (state.phase === 'question' && state.selected !== null) {
      const id = newAttemptId()
      dispatch({ type: 'check', attemptId: id })
      void submit(id, state.selected)
    } else if (state.phase === 'wrong') {
      dispatch({ type: 'tryAgain' })
      setRound((n) => n + 1)
      setRevealed(false)
    } else if (state.phase === 'offline' && state.attemptId !== null && state.selected !== null) {
      dispatch({ type: 'retry' })
      void submit(state.attemptId, state.selected)
    } else if (state.phase === 'save-failed') {
      void retrySave()
    }
  }

  const showEarlier = revealed && state.phase === 'question' && earlier !== undefined
  const earlierBesideResult = revealed && (state.phase === 'wrong' || state.phase === 'correct')
  return (
    <QuizView
      key={round}
      quiz={{ questionIndex, questionCount, prompt, choices: choices.map((c) => c.text) }}
      phase={showEarlier ? 'earlier' : state.phase}
      mode={mode}
      feedback={state.feedback ?? undefined}
      outcome={state.outcome ?? undefined}
      earlier={earlier}
      canReveal={earlier !== undefined}
      earlierRevealed={earlierBesideResult}
      preview={preview}
      replayHref={replayHref}
      nextHref={nextHref}
      onSelect={(index) => dispatch({ type: 'select', index })}
      onPrimary={onPrimary}
      onReveal={() => setRevealed(true)}
    />
  )
}
