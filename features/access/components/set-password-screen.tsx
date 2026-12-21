'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { completeFirstRunAction } from '@/features/access/actions/member-mutation-actions'
import { firstRunField } from '@/features/access/schemas'
import { SetPasswordForm, type SetPasswordStatus } from '@/features/access/components/set-password-form'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'

export function SetPasswordScreen() {
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<SetPasswordStatus>('idle')

  // The form stays mounted on failure, so the member keeps what they typed.
  async function submit(form: FormData) {
    setStatus('submitting')
    const result = await completeFirstRunAction(form)
    if (result.success) return router.replace('/lessons')
    if (!redirectOnLoss(result.error)) setStatus(firstRunField(Object.fromEntries(form)) === 'displayName' ? 'name-error' : 'password-error')
  }

  return <SetPasswordForm status={status} onSubmit={submit} />
}
