'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { completeFirstRunAction, setPasswordAction } from '@/features/access/actions/member-mutation-actions'
import { firstRunField, passwordsMatch } from '@/features/access/schemas'
import { SetPasswordForm, type SetPasswordStatus } from '@/features/access/components/set-password-form'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { useVisitorLocale } from '@/features/access/components/use-visitor-locale'

export function ExpiredLinkScreen({ signUpHref }: { signUpHref?: string }) {
  return <SetPasswordForm status="expired-link" signUpHref={signUpHref} onLocaleChange={useVisitorLocale()} />
}

export function SetPasswordScreen({
  recovery = false,
  nameOnly = false,
  languageChoice,
}: {
  recovery?: boolean
  nameOnly?: boolean
  languageChoice?: boolean
}) {
  const onLocaleChange = useVisitorLocale()
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<SetPasswordStatus>('idle')

  const failure = (input: unknown): SetPasswordStatus => {
    const field = recovery ? 'password' : firstRunField(input, !nameOnly)
    if (field === 'confirmPassword') return 'confirm-error'
    return field === 'password' && !nameOnly ? 'password-error' : field === 'nickname' ? 'nickname-error' : 'name-error'
  }

  // The form stays mounted on failure, so the member keeps what they typed.
  async function submit(form: FormData) {
    if (!nameOnly && !passwordsMatch(Object.fromEntries(form))) return setStatus('confirm-error')
    setStatus('submitting')
    const result = await (recovery ? setPasswordAction(form) : completeFirstRunAction(form))
    if (result.success) return router.replace('/')
    if (redirectOnLoss(result.error)) return
    if (result.error === 'conflict') return setStatus('same-password')
    setStatus(result.error !== 'invalid' ? 'unavailable' : failure(Object.fromEntries(form)))
  }

  return (
    <SetPasswordForm
      status={status}
      recovery={recovery}
      nameOnly={nameOnly}
      languageChoice={languageChoice}
      onSubmit={submit}
      onLocaleChange={onLocaleChange}
    />
  )
}
