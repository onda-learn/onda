'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { canSend, submitsOnKey, type MayStatus, type ThreadItem } from '@/features/companion/chat-state'
import { MessageResponse } from '@/features/shared/components/ai-elements/message'
import { QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'

const MAX_MESSAGE_CHARACTERS = 4000
const icon = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className: 'size-[22px]',
} as const

// The conversation about a draft, as a panel of the draft screen. The first line is interface text: an empty conversation makes no model call.
export function DraftChat({
  items,
  status,
  live,
  onSend,
  onStop,
  onRetry,
}: {
  items: ThreadItem[]
  status: MayStatus
  live?: boolean
  onSend: (text: string) => void
  onStop?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations('companion')
  const d = useTranslations('draft')
  const [draft, setDraft] = useState('')
  const thread = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const sendable = canSend(draft, status)

  // Stay on the newest message.
  useLayoutEffect(() => {
    const el = thread.current
    if (el) el.scrollTop = el.scrollHeight
  })
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [draft])

  return (
    <>
      <div className="flex flex-none items-center gap-2 border-b border-line pb-2">
        <Image src="/brand/may.svg" alt="" width={36} height={36} unoptimized className="shrink-0" />
        <h2 className="text-lg font-bold leading-tight">{t('name')}</h2>
        <span className="rounded-sm bg-selected px-1.5 text-sm font-bold text-primary">{t('badge')}</span>
      </div>
      <div
        ref={thread}
        tabIndex={0}
        aria-label={t('thread')}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3.5"
      >
        <div role="log" aria-live="off" aria-busy={status === 'replying'}>
          <Bubble from="may">{d('opening')}</Bubble>
          {items.map((item) =>
            item.kind === 'learner' || item.kind === 'may' ? (
              <Bubble key={item.id} from={item.kind}>
                {item.text}
              </Bubble>
            ) : null,
          )}
        </div>
        {status === 'replying' && !live && (
          <Bubble from="may">
            <span aria-hidden>…</span>
          </Bubble>
        )}
        {status === 'failed' && (
          <StateNotice tone="error" alert>
            <div className="flex items-center justify-between gap-2">
              <span>{t('failed')}</span>
              <QuietAction onClick={onRetry}>{t('retry')}</QuietAction>
            </div>
          </StateNotice>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (sendable) {
            onSend(draft.trim())
            setDraft('')
          }
          field.current?.focus({ preventScroll: true })
        }}
        className="flex flex-none items-end gap-1.5 rounded-3xl border border-line bg-tile p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus"
      >
        <textarea
          ref={field}
          rows={1}
          value={draft}
          aria-label={t('message')}
          placeholder={t('message')}
          enterKeyHint="send"
          maxLength={MAX_MESSAGE_CHARACTERS}
          onChange={(e) => setDraft(e.target.value)}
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
    </>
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
      {!mine && typeof children === 'string' ? <MessageResponse>{children}</MessageResponse> : children}
    </div>
  )
}
