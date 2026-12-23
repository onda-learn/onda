'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import {
  canSend,
  completedReply,
  contextLine,
  returnTarget,
  showSuggestions,
  submitsOnKey,
  type MayStatus,
  type Place,
  type ReturnTarget,
  type ThreadItem,
} from '@/features/companion/chat-state'
import { useVisualViewport } from '@/features/companion/use-visual-viewport'
import { MessageResponse } from '@/features/shared/components/ai-elements/message'
import { QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { DialogClose, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'

const STEP = {
  video: 'stepVideo',
  slides: 'stepSlides',
  quiz: 'stepQuiz',
  summary: 'stepSummary',
  home: 'stepHome',
} as const
const BACK = {
  video: 'backToVideo',
  slides: 'backToSlides',
  quiz: 'backToQuiz',
  lesson: 'backToLesson',
  home: 'backToHome',
  ocean: 'backToOcean',
  review: 'backToReview',
  profile: 'backToProfile',
} as const
const OPENING = {
  video: 'openingVideo',
  slides: 'openingSlides',
  quiz: 'openingQuiz',
  summary: 'openingSummary',
  home: 'openingHome',
} as const
const SUGGEST: Record<Place['step'], string[]> = {
  video: ['suggestVideoA', 'suggestVideoB'],
  slides: ['suggestSlidesA', 'suggestSlidesB'],
  quiz: ['suggestQuizA', 'suggestQuizB'],
  summary: ['suggestSummaryA', 'suggestSummaryB'],
  home: ['suggestHomeA'],
}

// Below this height the keyboard leaves little room: the suggestions go and the bars tighten.
const SHORT = 550
const NEAR_END = 36
// Within this distance of the top, the next page of older messages loads.
const NEAR_TOP = 120
// The database holds 1 to 4,000 characters in a message. A UTF-16 unit is never fewer than a character.
const MAX_MESSAGE_CHARACTERS = 4000

export type ConversationProps = {
  lesson: string
  place: Place
  // Where the return control leads. It follows the step unless the caller names another place.
  returnTo?: ReturnTarget
  items: ThreadItem[]
  status: MayStatus
  draft: string
  onDraft: (text: string) => void
  // The composer's send, and a tap on a suggestion. The first also clears the draft.
  onSubmit: () => void
  onSuggest: (text: string) => void
  onStop?: () => void
  onRetry?: () => void
  // The first meeting: one control closes the conversation and returns to the screen behind it.
  skip?: boolean
  // Older messages of the conversation outside lessons load as the learner scrolls up, or with the button at the top.
  older?: { hasMore: boolean; loading: boolean; onLoad?: () => void }
}

const icon = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className: 'size-[22px]',
} as const

// A full-screen dialog. The viewport sizing keeps the composer above the on-screen keyboard (E04-REQ-23).
export function MayConversation({ open, ...props }: ConversationProps & { open: boolean }) {
  const view = useVisualViewport()
  const short = open && !!view && view.height < SHORT
  return (
    <DialogContent
      onOpenAutoFocus={(e) => e.preventDefault()}
      style={view ? ({ '--vh': `${view.height}px`, '--top': `${view.top}px` } as React.CSSProperties) : undefined}
      className="left-1/2 top-[var(--top,0px)] flex h-[var(--vh,100dvh)] max-h-none w-full max-w-none -translate-y-0 flex-col overflow-hidden rounded-none bg-surface wide:top-1/2 wide:h-[min(calc(var(--vh,100dvh)-3rem),850px)] wide:max-w-[640px] wide:-translate-y-1/2 wide:rounded-xl"
    >
      <Body {...props} short={short} />
    </DialogContent>
  )
}

function Body({
  lesson,
  place,
  returnTo,
  items,
  status,
  draft,
  onDraft,
  onSubmit,
  onSuggest,
  onStop,
  onRetry,
  skip,
  older,
  short,
}: ConversationProps & { short: boolean }) {
  const t = useTranslations('companion')
  const thread = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const [follow, setFollow] = useState(true)

  // Focus lands in the composer on open (E04-REQ-29). The dialog's own focus step is skipped for it.
  useLayoutEffect(() => field.current?.focus({ preventScroll: true }), [])

  // The composer grows with its text, up to its max height.
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [draft])

  // Stay on the newest message until the learner scrolls up. A jump is never smooth, so reduced motion holds.
  const scrollToEnd = () => {
    const el = thread.current
    if (el) el.scrollTop = el.scrollHeight
  }
  useLayoutEffect(() => {
    if (follow) scrollToEnd()
  })

  // Older messages arrive above what the learner reads: the view keeps its place by the height they add.
  const holding = useRef<{ height: number; top: number; first: string | undefined } | null>(null)
  useLayoutEffect(() => {
    const el = thread.current
    const held = holding.current
    if (!el || !held || items[0]?.id === held.first) return
    el.scrollTop = el.scrollHeight - held.height + held.top
    holding.current = null
  })
  const loadOlder = () => {
    const el = thread.current
    if (!el || !older?.hasMore || older.loading) return
    holding.current = { height: el.scrollHeight, top: el.scrollTop, first: items[0]?.id }
    older.onLoad?.()
  }

  // A reply is announced once, when whole. The thread itself stays silent while it streams.
  const [seen, setSeen] = useState(status)
  const [announced, setAnnounced] = useState('')
  if (seen !== status) {
    setSeen(status)
    const text = completedReply(seen, status, items)
    if (text) setAnnounced(text)
  }

  const suggestFor = showSuggestions(items)
  const where = useContextLineOf(lesson)

  return (
    <>
      <Header place={place} returnTo={returnTo} where={where} />

      <div
        ref={thread}
        tabIndex={0}
        aria-label={t('thread')}
        onScroll={(e) => {
          const el = e.currentTarget
          setFollow(el.scrollHeight - el.clientHeight - el.scrollTop < NEAR_END)
          if (el.scrollTop < NEAR_TOP) loadOlder()
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-linear-to-b from-[#fafbff] to-surface px-4 pb-1.5 pt-3.5"
      >
        {older?.hasMore && (
          <div className="mb-3 flex justify-center">
            <QuietAction onClick={loadOlder} disabled={older.loading}>
              {older.loading ? t('loadingEarlier') : t('earlier')}
            </QuietAction>
          </div>
        )}
        <div role="log" aria-live="off" aria-busy={status === 'replying'}>
          {items.map((item) => (
            <Entry key={item.id} item={item} where={where} />
          ))}
        </div>
        {status === 'replying' && items.at(-1)?.id !== 'streaming' && (
          <Bubble from="may">
            <span aria-hidden>…</span>
          </Bubble>
        )}
        {status === 'failed' && (
          <div className="mb-3">
            <StateNotice tone="error" alert>
              <div className="flex items-center justify-between gap-2">
                <span>{t('failed')}</span>
                <QuietAction onClick={onRetry}>{t('retry')}</QuietAction>
              </div>
            </StateNotice>
          </div>
        )}
        {suggestFor && !short && <Suggestions step={suggestFor} onSuggest={onSuggest} />}
      </div>
      <p role="status" className="sr-only">
        {announced}
      </p>

      {skip && (
        <div className="flex flex-none justify-end px-3">
          <DialogClose asChild>
            <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-primary">
              {t('skip')}
            </button>
          </DialogClose>
        </div>
      )}

      <div
        className={`relative flex-none border-t border-line px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${short ? 'pt-1.5' : 'pt-2.5'}`}
      >
        {!follow && (
          <button
            type="button"
            aria-label={t('newest')}
            onClick={() => {
              scrollToEnd()
              setFollow(true)
            }}
            className="absolute bottom-[calc(100%+6px)] right-4 grid size-11 place-items-center rounded-full bg-surface text-primary shadow-[0_2px_12px_rgba(37,51,112,0.2)]"
          >
            <svg {...icon} strokeWidth={2}>
              <path d="M12 4V20M5 13L12 20L19 13" />
            </svg>
          </button>
        )}
        <Composer field={field} draft={draft} status={status} onDraft={onDraft} onSubmit={onSubmit} onStop={onStop} />
      </div>
    </>
  )
}

// The conversation outside lessons has no place of its own: it opens from several screens.
function useContextLineOf(lesson: string) {
  const t = useTranslations('companion')
  return (p: Place) => (p.step === 'home' ? '' : contextLine([lesson, t(STEP[p.step]), p.position]))
}

function Header({
  place,
  returnTo,
  where,
}: Pick<ConversationProps, 'place' | 'returnTo'> & { where: (p: Place) => string }) {
  const t = useTranslations('companion')
  return (
    <div className="flex flex-none items-center gap-2 border-b border-line px-3.5 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <DialogClose asChild>
        <button
          type="button"
          aria-label={t('close')}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-tile"
        >
          <svg {...icon} strokeWidth={2.4}>
            <path d="M15 5L8 12L15 19" />
          </svg>
        </button>
      </DialogClose>
      <Image src="/brand/may.svg" alt="" width={44} height={44} unoptimized className="shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <DialogTitle className="text-lg font-bold leading-tight">{t('name')}</DialogTitle>
          <span className="rounded-sm bg-selected px-1.5 text-sm font-bold text-primary">{t('badge')}</span>
        </div>
        {where(place) && <p className="truncate text-sm text-muted">{where(place)}</p>}
      </div>
      <DialogClose asChild>
        <button
          type="button"
          className="inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-bold text-primary"
        >
          {t(BACK[returnTo ?? (place.step === 'home' ? 'home' : returnTarget(place.step))])}
        </button>
      </DialogClose>
    </div>
  )
}

function Entry({ item, where }: { item: ThreadItem; where: (p: Place) => string }) {
  const t = useTranslations('companion')
  if (item.kind === 'day') {
    return (
      <div role="separator" aria-label={item.label} className="mb-3 mt-1 text-center text-sm font-semibold text-muted">
        <span aria-hidden>{item.label}</span>
      </div>
    )
  }
  if (item.kind === 'opened') {
    return (
      <div>
        {where(item.place) && (
          <p className="mb-4 mt-1 text-center text-sm font-semibold text-muted">{where(item.place)}</p>
        )}
        <Bubble from="may">{t(OPENING[item.place.step])}</Bubble>
      </div>
    )
  }
  return <Bubble from={item.kind}>{item.text}</Bubble>
}

function Suggestions({ step, onSuggest }: { step: Place['step']; onSuggest: (text: string) => void }) {
  const t = useTranslations('companion')
  return (
    <div className="flex flex-wrap gap-2">
      {SUGGEST[step].map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => onSuggest(t(key))}
          className="min-h-11 rounded-full border border-[#d8d4fa] px-3.5 text-sm font-bold text-primary"
        >
          {t(key)}
        </button>
      ))}
    </div>
  )
}

function Composer({
  field,
  draft,
  status,
  onDraft,
  onSubmit,
  onStop,
}: Pick<ConversationProps, 'draft' | 'status' | 'onDraft' | 'onSubmit' | 'onStop'> & {
  field: React.RefObject<HTMLTextAreaElement | null>
}) {
  const t = useTranslations('companion')
  const sendable = canSend(draft, status)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (sendable) onSubmit()
        field.current?.focus({ preventScroll: true })
      }}
      className="flex items-end gap-1.5 rounded-3xl border border-line bg-tile p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus focus-within:shadow-[0_0_0_5px_var(--color-ink)]"
    >
      <textarea
        ref={field}
        rows={1}
        value={draft}
        aria-label={t('message')}
        placeholder={t('message')}
        enterKeyHint="send"
        maxLength={MAX_MESSAGE_CHARACTERS}
        onChange={(e) => onDraft(e.target.value)}
        onKeyDown={(e) => {
          if (!submitsOnKey({ key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing })) return
          e.preventDefault()
          e.currentTarget.form?.requestSubmit()
        }}
        className="max-h-28 min-h-11 min-w-0 flex-1 resize-none bg-transparent p-2.5 text-base focus-visible:shadow-none! focus-visible:outline-0!"
      />
      {status === 'replying' ? (
        <button
          type="button"
          aria-label={t('stop')}
          onClick={onStop}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="size-[18px]" fill="currentColor">
            <rect x="5" y="5" width="14" height="14" rx="3" />
          </svg>
        </button>
      ) : (
        <button
          type="submit"
          aria-label={t('send')}
          disabled={!sendable}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white disabled:bg-disabled disabled:text-disabled-ink"
        >
          <svg {...icon} strokeWidth={2.5}>
            <path d="M12 20V4M5 11L12 4L19 11" />
          </svg>
        </button>
      )}
    </form>
  )
}

function Bubble({ from, children }: { from: 'may' | 'learner'; children: React.ReactNode }) {
  const t = useTranslations('companion')
  const mine = from === 'learner'
  return (
    <div
      className={`mb-4 w-fit max-w-[88%] break-words px-4 py-3 text-base ${mine ? 'ml-auto whitespace-pre-wrap rounded-[19px_19px_4px_19px] bg-primary text-white' : 'rounded-[19px_19px_19px_4px] bg-tile text-ink'}`}
    >
      <span className="sr-only">{mine ? t('you') : t('name')}: </span>
      {/* Mây's words are Markdown; the learner's stay as typed. */}
      {!mine && typeof children === 'string' ? <MessageResponse>{children}</MessageResponse> : children}
    </div>
  )
}
