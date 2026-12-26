'use client'

import { useRef, useState } from 'react'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { answerCodeAction, checkCodeAction } from '@/features/agent-access/actions/pairing-mutation-actions'
import { PairView, type PairStatus } from '@/features/agent-access/components/pair-view'
import type { ErrorCode } from '@/server/result'

const REFUSED: ErrorCode[] = ['not_found', 'invalid']

// The code lives only here, never in the address: a link could otherwise arrive with someone else's code filled in.
export function PairScreen({ name }: { name: string }) {
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<PairStatus>('enter')
  const code = useRef('')

  async function check(typed: string) {
    setStatus('checking')
    const result = await checkCodeAction(typed)
    if (result.success) {
      code.current = typed
      return setStatus('notice')
    }
    if (!redirectOnLoss(result.error)) setStatus(REFUSED.includes(result.error) ? 'refused' : 'unavailable')
  }

  async function answer(how: 'confirm' | 'decline') {
    setStatus(how === 'confirm' ? 'confirming' : 'declining')
    const result = await answerCodeAction(code.current, how)
    if (result.success) return setStatus(how === 'confirm' ? 'connected' : 'declined')
    if (!redirectOnLoss(result.error)) setStatus(REFUSED.includes(result.error) ? 'refused' : 'answer-unavailable')
  }

  return <PairView status={status} name={name} onCheck={(c) => void check(c)} onAnswer={(a) => void answer(a)} />
}
