'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Confetti } from '@/features/learning/components/confetti'
import { finishKey, type Left } from '@/features/learning/resume'
import type { Outcome, QuizPhase } from '@/features/learning/quiz-state'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'

export type QuizData = {
  questionIndex: number
  questionCount: number
  prompt: string
  choices: string[]
}

// The learner's last answer before this visit, shown after the reveal (review).
export type EarlierAnswer = { index: number; correct: boolean; feedback: string }

type Result = 'wrong' | 'correct' | 'earlier'

const LOCKED: QuizPhase[] = ['checking', 'wrong', 'correct', 'offline', 'save-failed', 'earlier']
const FEEDBACK: QuizPhase[] = ['wrong', 'correct', 'offline', 'save-failed', 'earlier']
const ROW_TONE: Record<Result, string> = {
  wrong: 'animate-wobble border-retry-line bg-retry shadow-[0_3px_var(--color-retry-lip)]',
  correct: 'border-success-line bg-success shadow-[0_3px_var(--color-success-lip)]',
  earlier: 'border-retry-line bg-retry shadow-[0_3px_var(--color-retry-lip)]',
}

// Check and Reveal remove the control that had focus: move it to the feedback, so the next Tab reaches the actions after it.
function useFeedbackFocus(phase: QuizPhase, earlierRevealed: boolean) {
  const feedbackBox = useRef<HTMLDivElement>(null)
  const seen = useRef({ phase, earlierRevealed })
  useEffect(() => {
    const before = seen.current
    seen.current = { phase, earlierRevealed }
    if ((before.phase !== phase || before.earlierRevealed !== earlierRevealed) && FEEDBACK.includes(phase))
      feedbackBox.current?.focus()
  }, [phase, earlierRevealed])
  return feedbackBox
}

function ResultNotice({
  ref,
  correct,
  children,
}: {
  ref?: React.Ref<HTMLDivElement>
  correct: boolean
  children?: React.ReactNode
}) {
  const t = useTranslations('quiz')
  return (
    <StateNotice ref={ref} tone={correct ? 'success' : 'warning'} title={correct ? t('correctTitle') : t('wrongTitle')}>
      {children}
    </StateNotice>
  )
}

// The verdict on the answer in this phase, with its explanation.
function VerdictNotice({
  ref,
  phase,
  feedback,
  outcome,
  earlier,
}: {
  ref?: React.Ref<HTMLDivElement>
  phase: QuizPhase
  feedback?: string
  outcome: Outcome
  earlier?: EarlierAnswer
}) {
  return (
    <>
      {phase === 'wrong' && (
        <ResultNotice ref={ref} correct={false}>
          {feedback}
        </ResultNotice>
      )}
      {phase === 'earlier' && earlier && (
        <ResultNotice ref={ref} correct={earlier.correct}>
          {earlier.feedback}
        </ResultNotice>
      )}
      {phase === 'correct' && (
        <ResultNotice ref={ref} correct>
          {feedback}
        </ResultNotice>
      )}
      {phase === 'save-failed' && (
        <ResultNotice ref={ref} correct={outcome === 'correct'}>
          {feedback}
        </ResultNotice>
      )}
    </>
  )
}

// Review only: the earlier answer, or the control that reveals it.
function EarlierReveal({
  ref,
  phase,
  mode,
  choices,
  earlier,
  canReveal,
  earlierRevealed,
  onReveal,
}: {
  ref: React.Ref<HTMLDivElement>
  phase: QuizPhase
  mode: 'practice' | 'review'
  choices: string[]
  earlier?: EarlierAnswer
  canReveal: boolean
  earlierRevealed: boolean
  onReveal?: () => void
}) {
  const tr = useTranslations('review')
  return (
    <>
      {earlierRevealed && earlier && (
        <StateNotice
          ref={ref}
          tone={earlier.correct ? 'success' : 'warning'}
          title={tr('earlierTitle', { answer: choices[earlier.index] ?? '' })}
        >
          {earlier.feedback}
        </StateNotice>
      )}
      {mode === 'review' &&
        canReveal &&
        !earlierRevealed &&
        (phase === 'question' || phase === 'wrong' || phase === 'correct') && (
          <QuietAction onClick={onReveal}>{tr('reveal')}</QuietAction>
        )}
    </>
  )
}

// The one main action of each phase.
function QuizPrimaryAction({
  phase,
  answered,
  nextHref,
  left,
  onPrimary,
}: {
  phase: QuizPhase
  answered: boolean
  nextHref: string
  left?: Left
  onPrimary?: () => void
}) {
  const t = useTranslations('quiz')
  const tr = useTranslations('review')
  const tl = useTranslations('lesson')
  return {
    question: (
      <PrimaryAction disabled={!answered} onClick={onPrimary}>
        {t('check')}
      </PrimaryAction>
    ),
    checking: <PrimaryAction disabled>{t('check')}</PrimaryAction>,
    wrong: <PrimaryAction onClick={onPrimary}>{t('tryAgain')}</PrimaryAction>,
    correct: <PrimaryAction href={nextHref}>{left ? tl(finishKey[left.kind]) : t('continue')}</PrimaryAction>,
    offline: <PrimaryAction onClick={onPrimary}>{t('retry')}</PrimaryAction>,
    'save-failed': <PrimaryAction onClick={onPrimary}>{t('retrySave')}</PrimaryAction>,
    earlier: <PrimaryAction href={nextHref}>{tr('done')}</PrimaryAction>,
  }[phase]
}

// Skip leaves an optional Quiz, unless the Continue of this phase already leads there.
function SkipAction({ href, continueHref }: { href?: string; continueHref?: string }) {
  const tl = useTranslations('lesson')
  if (!href || href === continueHref) return null
  return <QuietAction href={href}>{tl('skipOptional')}</QuietAction>
}

// Used for practice and for review. The learner can change the choice until it is checked.
// `feedback` is the explanation of the chosen choice, supplied by the server after Check.
export function QuizView({
  quiz,
  phase,
  mode = 'practice',
  selectedIndex = null,
  feedback,
  outcome = 'correct',
  earlier,
  canReveal = false,
  earlierRevealed = false,
  replayHref,
  nextHref,
  skipHref,
  left,
  companion,
  onSelect,
  onPrimary,
  onReveal,
}: {
  quiz: QuizData
  phase: QuizPhase
  mode?: 'practice' | 'review'
  selectedIndex?: number | null
  feedback?: string
  // The result that a failed save belongs to.
  outcome?: Outcome
  earlier?: EarlierAnswer
  canReveal?: boolean
  // Review, after Check: the earlier answer shows beside the new result.
  earlierRevealed?: boolean
  replayHref: string
  nextHref: string
  // Where Skip leads: the activity after this optional Quiz, while it is not complete.
  skipHref?: string
  // The last question only: what the learner still has to finish. It takes the place of Continue.
  left?: Left
  // The invitation to Mây, when the installation has a model configured.
  companion?: React.ReactNode
  onSelect?: (index: number) => void
  onPrimary?: () => void
  onReveal?: () => void
}) {
  const t = useTranslations('quiz')
  const tl = useTranslations('lesson')
  const [selected, setSelected] = useState(selectedIndex)
  const heading = useRef<HTMLHeadingElement>(null)
  // The question takes focus when it opens, for a learner who arrives from a video (E01-REQ-05.1).
  useEffect(() => heading.current?.focus(), [])
  const feedbackBox = useFeedbackFocus(phase, earlierRevealed)
  const lead = earlierRevealed ? undefined : feedbackBox

  // Try again already leads to what is left when that is this quiz.
  const quietContinue = phase === 'wrong' && !left?.here
  const continues = quietContinue || phase === 'correct'

  const locked = LOCKED.includes(phase)
  const resultByPhase: Partial<Record<QuizPhase, Result>> = {
    wrong: 'wrong',
    correct: 'correct',
    'save-failed': outcome,
    earlier: 'earlier',
  }
  const result = resultByPhase[phase]
  const shown = phase === 'earlier' && earlier ? earlier.index : selected
  const pick = (i: number) => {
    setSelected(i)
    onSelect?.(i)
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        {mode === 'practice' && (
          <p className="text-sm font-extrabold uppercase tracking-wide text-primary">
            {t('tag', { current: quiz.questionIndex, total: quiz.questionCount })}
          </p>
        )}
        <span className="ml-auto">
          <QuietAction href={replayHref}>↺ {t('replay')}</QuietAction>
        </span>
      </div>
      <h1 ref={heading} tabIndex={-1} className="mt-1 text-lg font-extrabold leading-[1.3] outline-none">
        {quiz.prompt}
      </h1>

      <ChoiceRows choices={quiz.choices} shown={shown} result={result} locked={locked} onPick={pick} />

      <div className="mt-4 flex flex-col gap-3">
        {phase === 'checking' && <StateNotice>{t('checking')}</StateNotice>}
        <VerdictNotice ref={lead} phase={phase} feedback={feedback} outcome={outcome} earlier={earlier} />
        {phase === 'offline' && (
          <StateNotice ref={lead} tone="warning" alert title={t('offline')}>
            {t('offlineHint')}
          </StateNotice>
        )}
        {phase === 'save-failed' && (
          <StateNotice tone="error" alert>
            {t('saveFailed')}
          </StateNotice>
        )}
        <EarlierReveal
          ref={feedbackBox}
          phase={phase}
          mode={mode}
          choices={quiz.choices}
          earlier={earlier}
          canReveal={canReveal}
          earlierRevealed={earlierRevealed}
          onReveal={onReveal}
        />
      </div>
      {companion && <div className="mt-4">{companion}</div>}
      {phase === 'correct' && <Confetti />}
      <Footer pinned>
        <QuizPrimaryAction
          phase={phase}
          answered={selected !== null}
          nextHref={nextHref}
          left={left}
          onPrimary={onPrimary}
        />
        {quietContinue && <QuietAction href={nextHref}>{left ? tl(finishKey[left.kind]) : t('continue')}</QuietAction>}
        <SkipAction href={skipHref} continueHref={continues ? nextHref : undefined} />
      </Footer>
    </>
  )
}

// The answer rows of a question. Review of a day uses them too, so the two read the same.
export function ChoiceRows({
  choices,
  shown,
  result,
  locked,
  onPick,
}: {
  choices: string[]
  shown: number | null
  result?: Result
  locked: boolean
  onPick: (index: number) => void
}) {
  const t = useTranslations('quiz')
  const resultLabel = { wrong: t('rowWrong'), correct: t('rowCorrect'), earlier: t('rowEarlier') }
  return (
    <div role="group" aria-label={t('choices')} className="mt-4 flex flex-col gap-3">
      {choices.map((text, i) => {
        const on = shown === i
        const mark = on ? result : undefined
        const tone = mark
          ? ROW_TONE[mark]
          : on
            ? 'border-selected-line bg-selected shadow-[0_3px_var(--color-selected-lip)]'
            : 'border-line bg-surface shadow-[0_3px_var(--color-lip)]'
        return (
          <button
            // react-doctor-disable-next-line react-doctor/no-array-index-as-key -- choices are plain strings in a fixed order; the index is the answer's identity
            key={i}
            type="button"
            aria-pressed={on}
            disabled={locked}
            onClick={() => onPick(i)}
            className={`flex min-h-14 w-full items-start gap-[13px] rounded-lg border-2 p-[13px] text-left font-semibold leading-snug disabled:opacity-100 ${tone}`}
          >
            <span
              className={`grid size-[33px] shrink-0 place-items-center rounded-sm ${on ? 'bg-primary text-white' : 'bg-tile text-tile-ink'}`}
            >
              {'ABCDEF'[i]}
            </span>
            <span className="min-w-0 flex-1 break-words pt-[5px]">
              {text}
              {mark && <span className="mt-0.5 block text-sm font-bold">{resultLabel[mark]}</span>}
            </span>
            {on && !mark && (
              <span aria-hidden className="pt-2 text-base font-bold leading-none">
                ✓
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
