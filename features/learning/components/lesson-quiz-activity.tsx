'use client'

import { useReducer, useState } from 'react'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { useMay } from '@/features/companion/components/may-provider'
import { checkAnswerAction, completeActivityAction } from '@/features/learning/actions/learning-mutation-actions'
import { QuizView, type EarlierAnswer } from '@/features/learning/components/quiz-view'
import { playCorrect, playWrong, readyAnswer } from '@/features/learning/correct-sound'
import { newAttemptId } from '@/features/learning/new-attempt-id'
import { initialQuizState, quizReducer } from '@/features/learning/quiz-state'
import type { Left } from '@/features/learning/resume'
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
  // The activity after this optional Quiz, while it is not complete.
  skipHref?: string
  // The last question only: what is left, if the Quiz is complete after it and if it is not.
  finish?: { complete?: Left; incomplete?: Left }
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

export function LessonQuizActivity({
  mode,
  questionId,
  prompt,
  choices,
  questionIndex,
  questionCount,
  activityId,
  replayHref,
  nextHref: nextHrefNow,
  skipHref,
  earlier: earlierNow,
  finish: finishNow,
}: Props) {
  const may = useMay()
  const leave = useLearningFailure()
  const [state, dispatch] = useReducer(quizReducer, initialQuizState)
  // Try again remounts the view so its local selection clears.
  const [round, setRound] = useState(0)
  const [revealed, setRevealed] = useState(false)
  // These stay as they were when the question opened: the page can render again after Check, with this attempt counted.
  // react-doctor-disable-next-line react-doctor/no-derived-useState -- the first value is kept on purpose
  const [nextHref] = useState(nextHrefNow)
  // react-doctor-disable-next-line react-doctor/no-derived-useState -- the first value is kept on purpose
  const [earlier] = useState(earlierNow)
  // react-doctor-disable-next-line react-doctor/no-derived-useState -- the first value is kept on purpose
  const [finish] = useState(finishNow)

  async function submit(attemptId: string, index: number) {
    const choice = choices[index]
    if (!choice) return
    const r = await attempt(() => checkAnswerAction({ attemptId, questionId, choiceId: choice.id }))
    // No router.refresh() here: when that read fails, Next reloads this URL and cancels the learner's tap on Continue.
    if (r.success) {
      if (r.data.isCorrect) playCorrect()
      else void playWrong()
      dispatch({ type: 'scored', ...r.data })
    } else if (!leave(r.error)) dispatch({ type: 'failed' })
  }

  async function retrySave() {
    if (!activityId) return
    const r = await attempt(() => completeActivityAction(activityId))
    if (r.success) dispatch({ type: 'saved', quizComplete: r.data.saved })
    else leave(r.error)
  }

  function onPrimary() {
    readyAnswer()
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
      replayHref={replayHref}
      nextHref={nextHref}
      skipHref={state.quizComplete ? undefined : skipHref}
      left={state.quizComplete ? finish?.complete : finish?.incomplete}
      onSelect={(index) => dispatch({ type: 'select', index })}
      onPrimary={onPrimary}
      onReveal={() => setRevealed(true)}
      companion={
        mode === 'practice' && may ? (
          <LessonMay step="quiz" question={{ id: questionId }} checked={state.phase !== 'question'} />
        ) : undefined
      }
    />
  )
}
