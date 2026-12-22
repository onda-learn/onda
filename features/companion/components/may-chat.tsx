'use client'

import { useReducer } from 'react'
import { chatReducer, type MayStatus, type Place, type ThreadItem } from '@/features/companion/chat-state'
import { MayConversation } from '@/features/companion/components/may-conversation'
import { MayInvitation } from '@/features/companion/components/may-invitation'
import { Dialog, DialogTrigger } from '@/features/shared/components/ui/dialog'

// The invitation row and the conversation it opens. A lesson step renders this only when the installation has a model configured.
// The open state and the unsent text live here, so closing the dialog keeps the text (E04-REQ-23). Everything else is the caller's:
// the thread, the status of the run and the callbacks.
export function MayChat({
  lesson,
  place,
  items,
  status = 'idle',
  initialDraft = '',
  defaultOpen = false,
  onSend,
  onStop,
  onRetry,
}: {
  lesson: string
  place: Place
  items: ThreadItem[]
  status?: MayStatus
  initialDraft?: string
  // The studio opens the conversation at once, to show it.
  defaultOpen?: boolean
  onSend?: (text: string) => void
  onStop?: () => void
  onRetry?: () => void
}) {
  const [chat, dispatch] = useReducer(chatReducer, { open: defaultOpen, draft: initialDraft })
  return (
    <Dialog open={chat.open} onOpenChange={(open) => dispatch({ type: open ? 'open' : 'close' })}>
      <DialogTrigger asChild>
        <MayInvitation step={place.step} />
      </DialogTrigger>
      <MayConversation
        open={chat.open}
        lesson={lesson}
        place={place}
        items={items}
        status={status}
        draft={chat.draft}
        onDraft={(text) => dispatch({ type: 'type', text })}
        onSubmit={() => {
          onSend?.(chat.draft.trim())
          dispatch({ type: 'sent' })
        }}
        onSuggest={(text) => onSend?.(text)}
        onStop={onStop}
        onRetry={onRetry}
      />
    </Dialog>
  )
}
