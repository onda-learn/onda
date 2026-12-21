'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { signInAction } from '@/features/access/actions/session-mutation-actions'
import { SignInForm, type SignInStatus } from '@/features/access/components/sign-in-form'
import { StateNotice } from '@/features/shared/components/state-notice'

export function SignInScreen() {
  const router = useRouter()
  const t = useTranslations('unavailable')
  const [status, setStatus] = useState<SignInStatus>('idle')
  const [unavailable, setUnavailable] = useState(false)

  async function submit(form: FormData) {
    setStatus('submitting')
    setUnavailable(false)
    const result = await signInAction(form)
    if (result.success) return router.replace(result.data.needsSetup ? '/set-password' : '/lessons')
    if (result.error === 'forbidden') return router.replace('/access-lost')
    if (result.error === 'unavailable') {
      setUnavailable(true)
      return setStatus('idle')
    }
    setStatus('error')
  }

  return (
    <>
      {unavailable && (
        <StateNotice tone="warning" alert title={t('title')}>
          {t('body')}
        </StateNotice>
      )}
      <SignInForm status={status} onSubmit={submit} />
    </>
  )
}
