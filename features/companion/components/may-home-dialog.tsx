'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { ThreadItem, MayStatus, ReturnTarget } from '@/features/companion/chat-state'
import { MayConversation } from '@/features/companion/components/may-conversation'
import { DECLINED_KEY, homeItems, type MessageContext } from '@/features/companion/conversation'
import type { HomeConversation } from '@/features/companion/services/may-for-home'
import { useDayLine } from '@/features/companion/use-day-line'
import { useMayConversation } from '@/features/companion/use-may-conversation'
import { Dialog } from '@/features/shared/components/ui/dialog'
import type { Locale } from '@/server/i18n/resolve-locale'

// The first meeting asks two questions: the skip control goes once both are answered.
const MEETING_QUESTIONS = 2

type DialogProps = {
  items: ThreadItem[]
  status: MayStatus
  returnTo?: ReturnTarget
  initialDraft?: string
  older?: React.ComponentProps<typeof MayConversation>['older']
  skip?: boolean
  onSend?: (text: string) => void
  onStop?: () => void
  onRetry?: () => void
} & Pick<React.ComponentProps<typeof Dialog>, 'open' | 'defaultOpen' | 'onOpenChange'>

// The full-screen conversation outside lessons, over a thread it is given. Its return control names the screen it opened from.
// The studio shows it as it is.
export function MayHomeDialog({
  items,
  status,
  returnTo = 'home',
  initialDraft = '',
  older,
  skip,
  onSend,
  onStop,
  onRetry,
  ...dialog
}: DialogProps) {
  const [draft, setDraft] = useState(initialDraft)
  return (
    <Dialog {...dialog}>
      <MayConversation
        open={dialog.open ?? true}
        lesson=""
        place={{ step: 'home' }}
        returnTo={returnTo}
        items={items}
        status={status}
        draft={draft}
        onDraft={setDraft}
        onSubmit={() => {
          onSend?.(draft.trim())
          setDraft('')
        }}
        onSuggest={(text) => onSend?.(text)}
        onStop={onStop}
        onRetry={onRetry}
        older={older}
        skip={skip}
      />
    </Dialog>
  )
}

// The same dialog over the learner's stored conversation, which belongs to no lesson. Opening it asks the server whether Mây speaks first.
// `meeting` is the run of the first meeting's greeting, when this visit started one. Its skip control stays until the learner has answered both questions.
export default function ConnectedMayHomeDialog({
  conversation,
  from,
  open,
  meeting,
  onOpenChange,
}: {
  conversation: HomeConversation
  from: ReturnTarget
  open: boolean
  meeting?: string
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('companion')
  const language = useLocale() as Locale
  const thread = useMayConversation(null, conversation)
  const dayLine = useDayLine(conversation.timeZone)
  const { open: ask, follow } = thread
  useEffect(() => {
    if (meeting) follow(meeting)
  }, [meeting, follow])
  // Once for each time the dialog opens. The server decides: one line a day, and only after the last message's day.
  useEffect(() => {
    if (open) void ask()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const items = homeItems(thread.messages, {
    declined: (topic, lang) => conversation.declined[lang as Locale]?.[topic] ?? t(DECLINED_KEY[topic]),
    timeZone: conversation.timeZone,
    dayLine,
    earlier: thread.hasMore,
    live: thread.status === 'replying' ? thread.partial : undefined,
  })
  const context: MessageContext = { step: 'home', language }
  const older = { hasMore: thread.hasMore, loading: thread.loadingOlder, onLoad: () => void thread.loadOlder() }
  return (
    <MayHomeDialog
      open={open}
      onOpenChange={onOpenChange}
      returnTo={from}
      older={older}
      skip={!!meeting && thread.messages.filter((m) => m.role === 'user').length < MEETING_QUESTIONS}
      items={items}
      status={thread.status}
      onSend={(text) => void thread.send(text, context)}
      onStop={thread.stop}
      onRetry={thread.retry}
    />
  )
}
