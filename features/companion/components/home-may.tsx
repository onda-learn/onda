'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import type { ReturnTarget } from '@/features/companion/chat-state'
import { meetMayAction } from '@/features/companion/actions/agent-run-mutation-actions'
import { MayControl } from '@/features/companion/components/may-control'
import type { HomeConversation } from '@/features/companion/services/may-for-home'

// The conversation code loads when Mây is first opened, so the home page does not carry it.
const Dialog = dynamic(() => import('@/features/companion/components/may-home-dialog'))

// Mây's control on a screen outside lessons (home, My Ocean, the review, the profile): it opens the one full-screen conversation,
// and its return control names `from`. It stays mounted after the first open, so a reply still being written is followed while
// the dialog is closed.
//
// `meet`: the conversation has no message and no run yet, so this may be the learner's first visit. The server decides, once:
// when it starts the first meeting, the conversation opens over the home page with Mây's greeting. Otherwise nothing changes.
export function HomeMay({
  conversation,
  from = 'home',
  meet = false,
}: {
  conversation: HomeConversation
  from?: ReturnTarget
  meet?: boolean
}) {
  const [state, setState] = useState<'closed' | 'open' | 'hidden'>('closed')
  const [meeting, setMeeting] = useState<string>()
  const asked = useRef(false)
  useEffect(() => {
    if (!meet || asked.current) return
    asked.current = true
    void meetMayAction()
      .then((started) => {
        if (started.success && started.data) {
          setMeeting(started.data.runId)
          setState('open')
        }
      })
      .catch(() => {})
  }, [meet])
  // The conversation moves focus to its field as it opens, so the dialog cannot know where focus came from.
  const control = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (state === 'hidden') control.current?.focus()
  }, [state])
  return (
    <>
      <MayControl ref={control} onClick={() => setState('open')} />
      {state !== 'closed' && (
        <Dialog
          conversation={conversation}
          from={from}
          meeting={meeting}
          open={state === 'open'}
          onOpenChange={(open) => {
            // Closing ends the meeting: opened by hand later, the conversation has no skip control.
            if (!open) setMeeting(undefined)
            setState(open ? 'open' : 'hidden')
          }}
        />
      )}
    </>
  )
}
