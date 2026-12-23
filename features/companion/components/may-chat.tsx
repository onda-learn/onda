'use client'

import { useEffect, useReducer, useRef } from 'react'
import {
  chatReducer,
  initialChat,
  type LessonPlace,
  type MayStatus,
  type ReturnTarget,
  type ThreadItem,
} from '@/features/companion/chat-state'
import { MayCard } from '@/features/companion/components/may-card'
import { MayConversation } from '@/features/companion/components/may-conversation'
import { MayInvitation } from '@/features/companion/components/may-invitation'
import type { Choice } from '@/features/companion/quick-choices'
import { Dialog } from '@/features/shared/components/ui/dialog'

// Choices that leave Mây and go back to the lesson: the card folds away.
const LEAVES: Choice['kind'][] = ['resume', 'alone', 'end']
// The role play runs in the full-screen conversation, so its choices open it.
const OPENS: Choice['kind'][] = ['rolePlay', 'again']

const NO_CHOICES: Choice[] = []

// Mây in a lesson step: the collapsed row, the expanded card and the full-screen conversation, over one thread.
// A step renders this only when the installation has a model configured. The state of the card, the dialog and the unsent text
// live here, so closing the dialog keeps the text (E04-REQ-23). The caller owns the rest: the thread, the run's status, the choices and the callbacks.
export function MayChat({
  lesson,
  place,
  returnTo,
  items,
  choices = NO_CHOICES,
  status = 'idle',
  initialDraft = '',
  defaultExpanded = false,
  defaultOpen = false,
  onChoose,
  onSend,
  onStop,
  onRetry,
  onExpand,
  onOpen,
  onClose,
}: {
  lesson: string
  place: LessonPlace
  returnTo?: ReturnTarget
  items: ThreadItem[]
  choices?: Choice[]
  status?: MayStatus
  initialDraft?: string
  // The studio shows the card expanded, and the conversation open, at once.
  defaultExpanded?: boolean
  defaultOpen?: boolean
  onChoose?: (choice: Choice) => void
  onSend?: (text: string) => void
  onStop?: () => void
  onRetry?: () => void
  // The lesson learns where the learner is when the card opens, and holds the video while the conversation is open.
  onExpand?: () => void
  onOpen?: () => void
  onClose?: () => void
}) {
  const [chat, dispatch] = useReducer(chatReducer, {
    ...initialChat,
    expanded: defaultExpanded || defaultOpen,
    open: defaultOpen,
    draft: initialDraft,
  })
  // Focus follows the learner's own expand and collapse, never a first render.
  const focusNext = useRef<'card' | 'row' | null>(null)
  const card = useRef<HTMLElement>(null)
  const row = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusNext.current === 'card')
      (
        card.current?.querySelector<HTMLElement>('[data-choice]') ?? card.current?.querySelector<HTMLElement>('button')
      )?.focus()
    if (focusNext.current === 'row') row.current?.focus()
    focusNext.current = null
  }, [chat.expanded])

  return (
    <Dialog
      open={chat.open}
      onOpenChange={(open) => {
        ;(open ? onOpen : onClose)?.()
        dispatch({ type: open ? 'open' : 'close' })
      }}
    >
      {chat.expanded ? (
        <MayCard
          ref={card}
          place={place}
          items={items}
          choices={choices}
          status={status}
          onRetry={onRetry}
          onChoose={(c) => {
            onChoose?.(c)
            if (OPENS.includes(c.kind)) {
              onOpen?.()
              dispatch({ type: 'open' })
            }
            if (LEAVES.includes(c.kind)) {
              focusNext.current = 'row'
              dispatch({ type: 'collapse' })
            }
          }}
          onCollapse={() => {
            focusNext.current = 'row'
            dispatch({ type: 'collapse' })
          }}
        />
      ) : (
        <MayInvitation
          ref={row}
          step={place.step}
          onClick={() => {
            onExpand?.()
            focusNext.current = 'card'
            dispatch({ type: 'expand' })
          }}
        />
      )}
      <MayConversation
        open={chat.open}
        lesson={lesson}
        place={place}
        returnTo={returnTo}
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
