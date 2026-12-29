'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  answerReviewAction,
  rateReviewAnswerAction,
  rateReviewCardAction,
} from '@/features/learning/actions/review-mutation-actions'
import {
  ReviewCardView,
  ReviewDoneView,
  ReviewQuestionView,
  type QuestionPhase,
  type RatingName,
} from '@/features/learning/components/review-session-views'
import { playCorrect, playWrong, readyAnswer } from '@/features/learning/correct-sound'
import { newAttemptId } from '@/features/learning/new-attempt-id'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import { fail, type Result } from '@/server/result'

export type SessionCard =
  | {
      itemId: string
      kind: 'question'
      questionId: string
      prompt: string
      choices: { id: string; text: string }[]
      replayHref: string
    }
  | { itemId: string; kind: 'flashcard'; front: string; back: string }

// A lost connection becomes a value, so the choice or the rating stays on screen (AD-10).
async function attempt<T>(call: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await call()
  } catch {
    return fail('unavailable')
  }
}

// A stale session (an item no longer due, a fourth item, one already rated) is read again from the server.
function useStep() {
  const router = useRouter()
  const leave = useLearningFailure()
  return (error: Parameters<typeof leave>[0]) => {
    if (error === 'conflict' || error === 'invalid') {
      router.refresh()
      return true
    }
    return leave(error)
  }
}

function QuestionStep({
  card,
  isLast,
  onNext,
}: {
  card: Extract<SessionCard, { kind: 'question' }>
  isLast: boolean
  onNext: (star: boolean) => void
}) {
  const leave = useStep()
  const [phase, setPhase] = useState<QuestionPhase>('question')
  const [selected, setSelected] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<string>()
  // A wrong answer is rated in the same call, so it may already hold the star.
  const star = useRef(false)
  // One id per submission and per rating: a retry resends it, so nothing is stored twice.
  const ids = useRef({ attempt: newAttemptId(), rating: newAttemptId() })

  async function check() {
    const choice = selected === null ? undefined : card.choices[selected]
    if (!choice) return
    readyAnswer()
    setPhase('checking')
    const r = await attempt(() =>
      answerReviewAction({ itemId: card.itemId, attemptId: ids.current.attempt, choiceId: choice.id }),
    )
    if (r.success) {
      if (r.data.isCorrect) playCorrect()
      else void playWrong()
      setFeedback(r.data.explanation)
      star.current = r.data.starEarned
      setPhase(r.data.isCorrect ? 'correct' : 'wrong')
    } else if (!leave(r.error)) setPhase('offline')
  }

  async function rate(rating: 'hard' | 'good' | 'easy') {
    setPhase('rating')
    const r = await attempt(() =>
      rateReviewAnswerAction({ ratingId: ids.current.rating, attemptId: ids.current.attempt, rating }),
    )
    if (r.success) onNext(r.data.starEarned)
    else if (!leave(r.error)) setPhase('rate-failed')
  }

  return (
    <ReviewQuestionView
      prompt={card.prompt}
      choices={card.choices.map((c) => c.text)}
      phase={phase}
      selectedIndex={selected}
      feedback={feedback}
      replayHref={card.replayHref}
      isLast={isLast}
      onSelect={setSelected}
      onCheck={() => void check()}
      onRate={(r) => void rate(r)}
      onNext={() => onNext(star.current)}
    />
  )
}

function CardStep({
  card,
  onNext,
}: {
  card: Extract<SessionCard, { kind: 'flashcard' }>
  onNext: (star: boolean) => void
}) {
  const leave = useStep()
  const [turned, setTurned] = useState(false)
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle')
  const [ratingId] = useState(newAttemptId)

  async function rate(rating: RatingName) {
    setState('saving')
    const r = await attempt(() => rateReviewCardAction({ ratingId, itemId: card.itemId, rating }))
    if (r.success) onNext(r.data.starEarned)
    else setState(leave(r.error) ? 'saving' : 'failed')
  }

  return (
    <ReviewCardView
      front={card.front}
      back={card.back}
      turned={turned}
      busy={state === 'saving'}
      failed={state === 'failed'}
      onTurn={() => setTurned(true)}
      onRate={(r) => void rate(r)}
    />
  )
}

// The items of one session, one after the other. The server returned them; the browser only moves on once it
// has stored each rating. Leaving keeps what was rated (E09-REQ-24).
export function DailyReviewSession({ cards, lessonsHref }: { cards: SessionCard[]; lessonsHref: string }) {
  const [index, setIndex] = useState(0)
  const [star, setStar] = useState(false)
  const card = cards[index]
  if (!card) return <ReviewDoneView lessonsHref={lessonsHref} starEarned={star} />
  const next = (earned: boolean) => {
    if (earned) setStar(true)
    setIndex((i) => i + 1)
  }
  return card.kind === 'question' ? (
    <QuestionStep key={card.itemId} card={card} isLast={index === cards.length - 1} onNext={next} />
  ) : (
    <CardStep key={card.itemId} card={card} onNext={next} />
  )
}
