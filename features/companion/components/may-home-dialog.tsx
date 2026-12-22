'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { ThreadItem, MayStatus } from '@/features/companion/chat-state'
import { MayConversation } from '@/features/companion/components/may-conversation'
import { DECLINED_KEY, homeItems, type MessageContext } from '@/features/companion/conversation'
import type { HomeConversation } from '@/features/companion/services/may-for-home'
import { useMayConversation } from '@/features/companion/use-may-conversation'
import { Dialog } from '@/features/shared/components/ui/dialog'
import type { Locale } from '@/server/i18n/resolve-locale'

type DialogProps = { items: ThreadItem[]; status: MayStatus; onSend?: (text: string) => void; onStop?: () => void; onRetry?: () => void } & Pick<React.ComponentProps<typeof Dialog>, 'open' | 'defaultOpen' | 'onOpenChange'>

// The full-screen conversation of the home page, over a thread it is given. The studio shows it as it is.
export function MayHomeDialog({ items, status, onSend, onStop, onRetry, ...dialog }: DialogProps) {
  const [draft, setDraft] = useState('')
  return (
    <Dialog {...dialog}>
      <MayConversation
        open={dialog.open ?? true}
        lesson=""
        place={{ step: 'home' }}
        returnTo="home"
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
      />
    </Dialog>
  )
}

// The same dialog over the learner's stored conversation, which belongs to no lesson.
export default function ConnectedMayHomeDialog({ conversation, open, onOpenChange }: { conversation: HomeConversation; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations('companion')
  const language = useLocale() as Locale
  const thread = useMayConversation(null, conversation)
  const items = homeItems(thread.messages, { declined: (topic, from) => conversation.declined[from as Locale]?.[topic] ?? t(DECLINED_KEY[topic]) })
  if (thread.partial) items.push({ id: 'streaming', kind: 'may', text: thread.partial })
  const context: MessageContext = { step: 'home', language }
  return <MayHomeDialog open={open} onOpenChange={onOpenChange} items={items} status={thread.status} onSend={(text) => void thread.send(text, context)} onStop={thread.stop} onRetry={thread.retry} />
}
