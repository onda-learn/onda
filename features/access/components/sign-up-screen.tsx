'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { verifyCodeAction } from '@/features/access/actions/session-mutation-actions'
import { signUpAction } from '@/features/access/actions/sign-up-mutation-actions'
import { SignInCodeForm, type SignInStatus } from '@/features/access/components/sign-in-form'
import { SignUpForm, type SignUpStatus } from '@/features/access/components/sign-up-form'
import { useVisitorLocale } from '@/features/access/components/use-visitor-locale'
import type { SignInMethod } from '@/server/settings/sign-in-method'

const FAILED = { invalid: 'invalid', forbidden: 'refused' } as const

export function SignUpScreen({ method }: { method: SignInMethod }) {
  const router = useRouter()
  const onLocaleChange = useVisitorLocale()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<SignUpStatus>('idle')
  const [codeStatus, setCodeStatus] = useState<SignInStatus | 'resent'>('idle')

  async function ask(address: string) {
    const form = new FormData()
    form.set('email', address)
    return signUpAction(form)
  }

  async function signUp(form: FormData) {
    setStatus('submitting')
    const address = String(form.get('email') ?? '')
    const result = await ask(address)
    if (!result.success) return setStatus(FAILED[result.error as keyof typeof FAILED] ?? 'unavailable')
    setEmail(address)
    setCodeStatus('idle')
    setStatus('sent')
  }

  async function resend() {
    setCodeStatus('submitting')
    const result = await ask(email)
    // The domain was removed meanwhile: the sign-up form holds the refusal.
    if (!result.success && result.error === 'forbidden') return setStatus('refused')
    if (!result.success) return setCodeStatus(result.error === 'unavailable' ? 'unavailable' : 'error')
    setCodeStatus('resent')
  }

  async function verify(form: FormData) {
    setCodeStatus('submitting')
    form.set('email', email)
    const result = await verifyCodeAction(form)
    if (result.success) return router.replace(result.data.needsSetup ? '/set-password' : '/')
    if (result.error === 'forbidden') return router.replace('/access-lost')
    setCodeStatus(result.error === 'unavailable' ? 'unavailable' : 'error')
  }

  if (method === 'otp' && status === 'sent') {
    return (
      <SignInCodeForm
        step="code"
        email={email}
        status={codeStatus}
        fromSignUp
        onSubmit={verify}
        onResend={resend}
        changeEmailHref="/sign-up"
        onLocaleChange={onLocaleChange}
      />
    )
  }

  return (
    <SignUpForm
      method={method}
      status={status}
      email={email}
      signInHref="/sign-in"
      onSubmit={signUp}
      onLocaleChange={onLocaleChange}
    />
  )
}
