'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { MayControl } from '@/features/companion/components/may-control'
import type { LoadedConversation } from '@/features/companion/conversation'

// The conversation code loads when Mây is first opened, so the home page does not carry it.
const Dialog = dynamic(() => import('@/features/companion/components/may-home-dialog'))

// Mây in the home greeting: a control that opens the full-screen conversation. It stays mounted after the first open,
// so a reply still being written is followed while the dialog is closed.
export function HomeMay({ conversation }: { conversation: LoadedConversation }) {
  const [state, setState] = useState<'closed' | 'open' | 'hidden'>('closed')
  return (
    <>
      <MayControl
        onClick={(e) => {
          // Safari does not focus a button on click, and focus returns to the control when the dialog closes.
          e.currentTarget.focus()
          setState('open')
        }}
      />
      {state !== 'closed' && <Dialog conversation={conversation} open={state === 'open'} onOpenChange={(open) => setState(open ? 'open' : 'hidden')} />}
    </>
  )
}
