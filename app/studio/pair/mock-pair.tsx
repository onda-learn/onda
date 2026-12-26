'use client'

import { useState } from 'react'
import { PairView, type PairStatus } from '@/features/agent-access/components/pair-view'

// Every code is right and every answer succeeds; the other outcomes have their own states.
export function MockPair({ initial }: { initial: PairStatus }) {
  const [status, setStatus] = useState(initial)
  return (
    <PairView
      status={status}
      name="Lan"
      device="Lan-MacBook (macOS)"
      backHref="/studio/profile"
      homeHref="/studio/home"
      onCheck={() => setStatus('notice')}
      onAnswer={(answer) => setStatus(answer === 'confirm' ? 'connected' : 'declined')}
    />
  )
}
