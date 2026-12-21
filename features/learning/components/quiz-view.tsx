'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'

export type QuizPhase = 'question' | 'checking' | 'wrong' | 'correct' | 'offline' | 'save-failed' | 'earlier'

export type QuizData = {
  questionIndex: number
  questionCount: number
  prompt: string
  choices: string[]
  wrongFeedback: string
  correctFeedback: string
}

type Result = 'wrong' | 'correct' | 'earlier'

const RESULT_BY_PHASE: Partial<Record<QuizPhase, Result>> = { wrong: 'wrong', correct: 'correct', 'save-failed': 'correct', earlier: 'earlier' }
const LOCKED: QuizPhase[] = ['checking', 'wrong', 'correct', 'save-failed', 'earlier']
const ROW_TONE: Record<Result, string> = {
  wrong: 'border-[#e89936] bg-[#fff5e4] shadow-[0_3px_#ffdfb0]',
  correct: 'border-[#1bb79a] bg-[#e3faf3] shadow-[0_3px_#ace7d8]',
  earlier: 'border-[#e89936] bg-[#fff5e4] shadow-[0_3px_#ffdfb0]',
}

// Used for practice and for review. The learner can change the choice until it is checked.
export function QuizView({
  quiz,
  phase,
  mode = 'practice',
  selectedIndex = null,
  replayHref,
  nextHref,
  onPrimary,
}: {
  quiz: QuizData
  phase: QuizPhase
  mode?: 'practice' | 'review'
  selectedIndex?: number | null
  replayHref: string
  nextHref: string
  onPrimary?: () => void
}) {
  const t = useTranslations('quiz')
  const tr = useTranslations('review')
  const [selected, setSelected] = useState(selectedIndex)
  const locked = LOCKED.includes(phase)
  const result = RESULT_BY_PHASE[phase]
  const resultLabel = { wrong: t('rowWrong'), correct: t('rowCorrect'), earlier: t('rowEarlier') }

  const primary = {
    question: <PrimaryAction disabled={selected === null} onClick={onPrimary}>{t('check')}</PrimaryAction>,
    checking: <PrimaryAction disabled>{t('check')}</PrimaryAction>,
    wrong: <PrimaryAction onClick={onPrimary}>{t('tryAgain')}</PrimaryAction>,
    correct: <PrimaryAction href={nextHref}>{t('continue')}</PrimaryAction>,
    offline: <PrimaryAction onClick={onPrimary}>{t('retry')}</PrimaryAction>,
    'save-failed': <PrimaryAction onClick={onPrimary}>{t('retrySave')}</PrimaryAction>,
    earlier: <PrimaryAction href={nextHref}>{tr('done')}</PrimaryAction>,
  }[phase]

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-[1.35px] text-brand">
          {mode === 'review' ? tr('tag') : t('tag', { current: quiz.questionIndex, total: quiz.questionCount })}
        </p>
        <QuietAction href={replayHref}>↺ {t('replay')}</QuietAction>
      </div>
      <h1 className="mt-1 text-xl font-extrabold leading-snug tracking-[-0.5px] min-[366px]:text-[21px]">{quiz.prompt}</h1>
      {mode === 'review' && phase === 'question' && <p className="mt-2 text-muted">{tr('intro')}</p>}

      <div role="group" aria-label={t('choices')} className="mt-4 flex flex-col gap-3">
        {quiz.choices.map((text, i) => {
          const on = selected === i
          const mark = on ? result : undefined
          const tone = mark ? ROW_TONE[mark] : on ? 'border-[#7061ee] bg-wash shadow-[0_3px_#b8adff]' : 'border-line bg-white shadow-[0_3px_#e9edf5]'
          return (
            <button
              key={text}
              type="button"
              aria-pressed={on}
              disabled={locked}
              onClick={() => setSelected(i)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-[18px] border-2 p-3 text-left font-semibold leading-snug disabled:opacity-100 ${tone}`}
            >
              <span className={`grid size-8 shrink-0 place-items-center rounded-[11px] ${on ? 'bg-action text-white' : 'bg-[#f1f3fc] text-[#586184]'}`}>
                {'ABCDEF'[i]}
              </span>
              <span className="flex-1">
                {text}
                {mark && <span className="mt-0.5 block text-sm font-bold">{resultLabel[mark]}</span>}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {phase === 'checking' && <StateNotice>{t('checking')}</StateNotice>}
        {(phase === 'wrong' || phase === 'earlier') && (
          <StateNotice tone="warning" title={t('wrongTitle')}>{quiz.wrongFeedback}</StateNotice>
        )}
        {(phase === 'correct' || phase === 'save-failed') && (
          <StateNotice tone="success" title={t('correctTitle')}>{quiz.correctFeedback}</StateNotice>
        )}
        {phase === 'offline' && (
          <StateNotice tone="warning" alert title={t('offline')}>{t('offlineHint')}</StateNotice>
        )}
        {phase === 'save-failed' && <StateNotice tone="error" alert>{t('saveFailed')}</StateNotice>}
      </div>
      <Footer>{primary}</Footer>
    </>
  )
}
