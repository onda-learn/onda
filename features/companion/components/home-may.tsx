'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import type { ReturnTarget } from '@/features/companion/chat-state'
import { MayControl } from '@/features/companion/components/may-control'
import type { HomeConversation } from '@/features/companion/services/may-for-home'

// The conversation code loads when Mây is first opened, so the home page does not carry it.
const Dialog = dynamic(() => import('@/features/companion/components/may-home-dialog'))

// Mây's control on a screen outside lessons (home, My Ocean, the review, the profile): it opens the one full-screen conversation,
// and its return control names `from`. It stays mounted after the first open, so a reply still being written is followed while
// the dialog is closed.
export function HomeMay({ conversation, from = 'home' }: { conversation: HomeConversation; from?: ReturnTarget }) {
  const [state, setState] = useState<'closed' | 'open' | 'hidden'>('closed')
  // The conversation moves focus to its field as it opens, so the dialog cannot know where focus came from.
  const control = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (state === 'hidden') control.current?.focus()
  }, [state])
  return (
    <>
      <MayControl
        ref={control}
        onClick={() => setState('open')}
      />
      {state !== 'closed' && <Dialog conversation={conversation} from={from} open={state === 'open'} onOpenChange={(open) => setState(open ? 'open' : 'hidden')} />}
    </>
  )
}
