'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signInAction } from '@/features/access/actions/session-mutation-actions'
import { SignInForm, type SignInStatus } from '@/features/access/components/sign-in-form'

export function SignInScreen() {
  const router = useRouter()
  const [status, setStatus] = useState<SignInStatus>('idle')

  async function submit(form: FormData) {
    setStatus('submitting')
    const result = await signInAction(form)
    if (result.success) return router.replace(result.data.needsSetup ? '/set-password' : '/lessons')
    if (result.error === 'forbidden') return router.replace('/access-lost')
    setStatus(result.error === 'unavailable' ? 'unavailable' : 'error')
  }

  return <SignInForm status={status} onSubmit={submit} />
}
