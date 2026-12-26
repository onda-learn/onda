'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Confetti } from '@/features/learning/components/confetti'
import { ChoiceRows } from '@/features/learning/components/quiz-view'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { StarCount } from '@/features/shared/components/star-count'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Button } from '@/features/shared/components/ui/button'

export type RatingName = 'again' | 'hard' | 'good' | 'easy'
export type QuestionPhase = 'question' | 'checking' | 'wrong' | 'correct' | 'offline' | 'rating' | 'rate-failed'

// How the item felt. The server stores the rating and sets the next return (E09-REQ-21, 22).
function RatingButtons({
  title,
  options,
  busy,
  onRate,
}: {
  title: string
  options: RatingName[]
  busy: boolean
  onRate: (r: RatingName) => void
}) {
  const t = useTranslations('dailyReview')
  return (
    <div role="group" aria-labelledby="rating-title" className="flex flex-col gap-2">
      <p id="rating-title" className="text-base font-bold">
        {title}
      </p>
      <div className={`grid gap-2 ${options.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {options.map((r) => (
          <Button
            key={r}
            type="button"
            variant="quiet"
            disabled={busy}
            onClick={() => onRate(r)}
            className="min-h-14 rounded-md border-2 border-line bg-surface px-1 text-base text-ink shadow-[0_3px_var(--color-lip)]"
          >
            {t(r)}
          </Button>
        ))}
      </div>
    </div>
  )
}

// The answer is right, whether or not its rating is saved yet.
const isRated = (phase: QuestionPhase) => phase === 'correct' || phase === 'rating' || phase === 'rate-failed'

function ReviewNotices({
  ref,
  phase,
  feedback,
}: {
  ref: React.Ref<HTMLDivElement>
  phase: QuestionPhase
  feedback?: string
}) {
  const t = useTranslations('quiz')
  return (
    <div className="mt-4 flex flex-col gap-3">
      {phase === 'checking' && <StateNotice>{t('checking')}</StateNotice>}
      {phase === 'wrong' && (
        <StateNotice ref={ref} tone="warning" title={t('wrongTitle')}>
          {feedback}
        </StateNotice>
      )}
      {isRated(phase) && (
        <StateNotice ref={ref} tone="success" title={t('correctTitle')}>
          {feedback}
        </StateNotice>
      )}
      {isRated(phase) && <Confetti />}
      {phase === 'offline' && (
        <StateNotice ref={ref} tone="warning" alert title={t('offline')}>
          {t('offlineHint')}
        </StateNotice>
      )}
      {phase === 'rate-failed' && (
        <StateNotice tone="error" alert>
          {t('saveFailed')}
        </StateNotice>
      )}
    </div>
  )
}

function ReviewActions({
  phase,
  answered,
  replayHref,
  isLast,
  onCheck,
  onRate,
  onNext,
}: {
  phase: QuestionPhase
  answered: boolean
  replayHref: string
  isLast: boolean
  onCheck?: () => void
  onRate?: (rating: Exclude<RatingName, 'again'>) => void
  onNext?: () => void
}) {
  const t = useTranslations('quiz')
  const tr = useTranslations('review')
  const td = useTranslations('dailyReview')
  return (
    <Footer pinned>
      {phase === 'question' && (
        <PrimaryAction disabled={!answered} onClick={onCheck}>
          {t('check')}
        </PrimaryAction>
      )}
      {phase === 'checking' && <PrimaryAction disabled>{t('check')}</PrimaryAction>}
      {phase === 'offline' && <PrimaryAction onClick={onCheck}>{t('retry')}</PrimaryAction>}
      {isRated(phase) && (
        <RatingButtons
          title={td('rateAnswerTitle')}
          options={['hard', 'good', 'easy']}
          busy={phase === 'rating'}
          onRate={(r) => r !== 'again' && onRate?.(r)}
        />
      )}
      {phase === 'wrong' && (
        <>
          <PrimaryAction onClick={onNext}>{isLast ? tr('done') : td('next')}</PrimaryAction>
          <QuietAction href={replayHref}>↺ {t('replay')}</QuietAction>
        </>
      )}
    </Footer>
  )
}

// The question opens unanswered. A wrong answer is already rated; a correct one asks how it felt.
export function ReviewQuestionView({
  prompt,
  choices,
  phase,
  selectedIndex,
  feedback,
  replayHref,
  isLast,
  onSelect,
  onCheck,
  onRate,
  onNext,
}: {
  prompt: string
  choices: string[]
  phase: QuestionPhase
  selectedIndex: number | null
  feedback?: string
  replayHref: string
  isLast: boolean
  onSelect?: (index: number) => void
  onCheck?: () => void
  onRate?: (rating: Exclude<RatingName, 'again'>) => void
  onNext?: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const notice = useRef<HTMLDivElement>(null)
  useEffect(() => heading.current?.focus(), [])
  // The control that had focus goes away on Check: the feedback takes it, as in a lesson.
  useEffect(() => {
    if (phase === 'wrong' || phase === 'correct' || phase === 'offline') notice.current?.focus()
  }, [phase])

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="mt-1 text-lg font-extrabold leading-[1.3] outline-none">
        {prompt}
      </h1>
      <ChoiceRows
        choices={choices}
        shown={selectedIndex}
        result={phase === 'wrong' ? 'wrong' : isRated(phase) ? 'correct' : undefined}
        locked={phase !== 'question'}
        onPick={(i) => onSelect?.(i)}
      />
      <ReviewNotices ref={notice} phase={phase} feedback={feedback} />
      <ReviewActions
        phase={phase}
        answered={selectedIndex !== null}
        replayHref={replayHref}
        isLast={isLast}
        onCheck={onCheck}
        onRate={onRate}
        onNext={onNext}
      />
    </>
  )
}

// The front, then the back on request. The back takes focus when it appears, so a screen reader reads it, and it
// appears without motion under the reduced-motion preference.
export function ReviewCardView({
  front,
  back,
  turned,
  busy,
  failed,
  onTurn,
  onRate,
}: {
  front: string
  back: string
  turned: boolean
  busy: boolean
  failed: boolean
  onTurn?: () => void
  onRate?: (rating: RatingName) => void
}) {
  const t = useTranslations('dailyReview')
  const tq = useTranslations('quiz')
  const heading = useRef<HTMLHeadingElement>(null)
  const backBox = useRef<HTMLDivElement>(null)
  useEffect(() => heading.current?.focus(), [])
  useEffect(() => {
    if (turned) backBox.current?.focus()
  }, [turned])
  return (
    <>
      <div className="mt-1 rounded-xl border-2 border-line p-5 shadow-[0_3px_var(--color-lip)]">
        <h1 ref={heading} tabIndex={-1} className="break-words text-lg font-extrabold leading-[1.3] outline-none">
          {front}
        </h1>
      </div>
      {turned && (
        <div
          ref={backBox}
          tabIndex={-1}
          className="mt-4 rounded-xl bg-hint p-5 outline-none motion-safe:animate-card-turn"
          data-card-back
        >
          <p className="text-sm font-extrabold uppercase tracking-wide text-primary">{t('answer')}</p>
          <p className="mt-1 break-words text-base">{back}</p>
        </div>
      )}
      {failed && (
        <div className="mt-4">
          <StateNotice tone="error" alert>
            {tq('saveFailed')}
          </StateNotice>
        </div>
      )}
      <Footer pinned>
        {turned ? (
          <RatingButtons
            title={t('rateCardTitle')}
            options={['again', 'hard', 'good', 'easy']}
            busy={busy}
            onRate={(r) => onRate?.(r)}
          />
        ) : (
          <PrimaryAction onClick={onTurn}>{t('showAnswer')}</PrimaryAction>
        )}
      </Footer>
    </>
  )
}

// After the last item: the review is done, and a lesson is one tap away. No count, no word about missed days (E09-REQ-23).
// The star line shows only when this session earned the day's review star.
export function ReviewDoneView({ lessonsHref, starEarned = false }: { lessonsHref: string; starEarned?: boolean }) {
  const t = useTranslations('dailyReview')
  const ts = useTranslations('summary')
  const heading = useRef<HTMLHeadingElement>(null)
  // The last rating removed the control that had focus: the heading takes it.
  useEffect(() => heading.current?.focus(), [])
  return (
    <>
      <Mascot size={88} />
      <h1 ref={heading} tabIndex={-1} className="mb-section text-xl font-extrabold outline-none">
        {t('doneTitle')}
      </h1>
      <StateNotice tone="success">{t('doneBody')}</StateNotice>
      {starEarned && (
        <ul className="mt-4">
          <li className="flex items-center justify-between gap-3 rounded-lg bg-tile px-4 py-2.5">
            <span className="font-semibold">{t('rewardReview')}</span>
            <StarCount label={ts('rewardStars', { count: 1 })}>+1</StarCount>
          </li>
        </ul>
      )}
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('lessons')}</PrimaryAction>
      </Footer>
    </>
  )
}
