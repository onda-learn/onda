'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { MayControl } from '@/features/companion/components/may-control'
import type { HomeConversation } from '@/features/companion/services/may-for-home'

// The conversation code loads when Mây is first opened, so the home page does not carry it.
const Dialog = dynamic(() => import('@/features/companion/components/may-home-dialog'))

// Mây in the home greeting: a control that opens the full-screen conversation. It stays mounted after the first open,
// so a reply still being written is followed while the dialog is closed.
export function HomeMay({ conversation }: { conversation: HomeConversation }) {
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
      {state !== 'closed' && <Dialog conversation={conversation} open={state === 'open'} onOpenChange={(open) => setState(open ? 'open' : 'hidden')} />}
    </>
  )
}
