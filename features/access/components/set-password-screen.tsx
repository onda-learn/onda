'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { completeFirstRunAction, setPasswordAction } from '@/features/access/actions/member-mutation-actions'
import { firstRunField } from '@/features/access/schemas'
import { SetPasswordForm, type SetPasswordStatus } from '@/features/access/components/set-password-form'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'

export function SetPasswordScreen({ recovery = false, nameOnly = false }: { recovery?: boolean; nameOnly?: boolean }) {
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<SetPasswordStatus>('idle')

  // The form stays mounted on failure, so the member keeps what they typed.
  async function submit(form: FormData) {
    setStatus('submitting')
    const result = await (recovery ? setPasswordAction(form) : completeFirstRunAction(form))
    if (result.success) return router.replace('/')
    if (redirectOnLoss(result.error)) return
    setStatus(result.error !== 'invalid' ? 'unavailable' : !recovery && (nameOnly || firstRunField(Object.fromEntries(form)) === 'displayName') ? 'name-error' : 'password-error')
  }

  return <SetPasswordForm status={status} recovery={recovery} nameOnly={nameOnly} onSubmit={submit} />
}
