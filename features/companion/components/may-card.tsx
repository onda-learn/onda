'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import {
  contextLine,
  latestExchange,
  type LessonPlace,
  type MayStatus,
  type ThreadItem,
} from '@/features/companion/chat-state'
import { CHOICE_KEY, type Choice } from '@/features/companion/quick-choices'
import { MessageResponse } from '@/features/shared/components/ai-elements/message'
import { QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { DialogTrigger } from '@/features/shared/components/ui/dialog'

const STEP = { video: 'stepVideo', slides: 'stepSlides', quiz: 'stepQuiz', summary: 'stepSummary' } as const
const INTRO = { video: 'cardVideo', slides: 'cardSlides', quiz: 'cardQuiz', summary: 'cardSummary' } as const

const choiceClass =
  'min-h-11 flex-auto rounded-md border border-[#d2cefb] bg-surface px-3 py-2 text-sm font-bold leading-tight text-primary shadow-[0_2px_#d2cefb] disabled:border-line disabled:bg-disabled disabled:text-disabled-ink disabled:shadow-none'

// The expanded card: the latest exchange of the thread and up to two quick choices. The same thread fills the full-screen conversation,
// which the last control opens (the dialog trigger).
export function MayCard({
  place,
  items,
  choices,
  status = 'idle',
  onChoose,
  onCollapse,
  onRetry,
  ref,
}: {
  place: LessonPlace
  items: ThreadItem[]
  choices: Choice[]
  status?: MayStatus
  onChoose?: (choice: Choice) => void
  onCollapse: () => void
  onRetry?: () => void
  ref?: React.Ref<HTMLElement>
}) {
  const t = useTranslations('companion')
  const { learner, may } = latestExchange(items)
  const replying = status === 'replying'
  // Keep the card's end above the pinned footer while a reply grows, until the learner scrolls by hand. A jump, never smooth, so reduced motion holds.
  const end = useRef<HTMLDivElement>(null)
  const held = useRef(false)
  const shown = useRef<string | null>(null)
  useEffect(() => {
    const hold = () => (held.current = true)
    const events = ['wheel', 'touchmove', 'keydown'] as const
    for (const e of events) window.addEventListener(e, hold, { passive: true })
    return () => {
      for (const e of events) window.removeEventListener(e, hold)
    }
  }, [])
  useEffect(() => {
    const now = `${learner}|${may}|${status}`
    const before = shown.current
    shown.current = now
    if (before === null || before === now) return
    if (status === 'replying' && !may) held.current = false
    if (!held.current) end.current?.scrollIntoView({ block: 'end' })
  }, [learner, may, status])
  const label = (c: Choice) => (c.kind === 'hint' ? t('choiceHint', { n: c.n }) : t(CHOICE_KEY[c.kind]))
  return (
    <aside
      ref={ref}
      aria-label={t('name')}
      className="rounded-xl border border-[#d9e7f5] bg-linear-125 from-[#e3f9f8] to-[#f1f1ff] p-3.5"
    >
      <div className="flex items-center gap-2.5">
        <Image src="/brand/may.svg" alt="" width={48} height={48} unoptimized className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-lg font-bold leading-tight text-ink">
            {t('name')}
            <span className="rounded-sm bg-selected px-1.5 text-sm font-bold text-primary">{t('badge')}</span>
          </p>
          {/* The lesson title is already on the screen above the card. */}
          <p className="truncate text-sm text-muted">{contextLine([t(STEP[place.step]), place.position])}</p>
        </div>
        <button
          type="button"
          aria-expanded
          onClick={onCollapse}
          className="inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-bold text-primary"
        >
          {t('collapse')}
        </button>
      </div>
      {/* While Mây writes, the region is busy: a screen reader hears the reply once, when it is whole. */}
      <div aria-live="polite" aria-busy={replying} className="mt-3 flex flex-col gap-2 text-base">
        {learner && (
          <p className="ml-auto w-fit max-w-[95%] whitespace-pre-wrap break-words rounded-[15px_15px_3px_15px] bg-primary px-3.5 py-2 text-sm font-semibold text-white">
            {learner}
          </p>
        )}
        {status === 'failed' ? (
          <StateNotice tone="error" alert>
            <div className="flex items-center justify-between gap-2">
              <span>{t('failed')}</span>
              <QuietAction onClick={onRetry}>{t('retry')}</QuietAction>
            </div>
          </StateNotice>
        ) : (
          <div className="break-words rounded-[4px_16px_16px_16px] bg-surface px-3.5 py-3 text-ink">
            {learner || may ? (
              may == null ? (
                <span aria-hidden>…</span>
              ) : (
                <MessageResponse>{may}</MessageResponse>
              )
            ) : (
              t(INTRO[place.step])
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {choices.map((c) => (
          <button
            key={c.kind}
            type="button"
            data-choice
            disabled={replying}
            onClick={() => onChoose?.(c)}
            className={choiceClass}
          >
            {label(c)}
          </button>
        ))}
        <DialogTrigger asChild>
          <button type="button" className="min-h-11 w-full rounded-md px-3 py-2 text-sm font-bold text-primary">
            {t('openChat')}
          </button>
        </DialogTrigger>
      </div>
      {/* The pinned footer is about 6rem tall; the margin keeps the end clear of it. */}
      <div ref={end} aria-hidden className="scroll-mb-32" />
    </aside>
  )
}
