'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { requestCodeAction, signInAction, verifyCodeAction } from '@/features/access/actions/session-mutation-actions'
import { SignInCodeForm, SignInForm, type CodeStep, type SignInStatus } from '@/features/access/components/sign-in-form'
import { useVisitorLocale } from '@/features/access/components/use-visitor-locale'
import type { SignInMethod } from '@/server/settings/sign-in-method'

type Props = { signUpHref?: string; destination?: '/' | '/pair' }

export const SignInScreen = ({ method, ...props }: Props & { method: SignInMethod }) =>
  method === 'otp' ? <CodeSignIn {...props} /> : <PasswordSignIn {...props} />

function PasswordSignIn({ signUpHref, destination = '/' }: Props) {
  const router = useRouter()
  const onLocaleChange = useVisitorLocale()
  const [status, setStatus] = useState<SignInStatus>('idle')

  async function submit(form: FormData) {
    setStatus('submitting')
    const result = await signInAction(form)
    if (result.success) return router.replace(result.data.needsSetup ? '/set-password' : destination)
    if (result.error === 'forbidden') return router.replace('/access-lost')
    setStatus(result.error === 'unavailable' ? 'unavailable' : 'error')
  }

  return <SignInForm status={status} signUpHref={signUpHref} onSubmit={submit} onLocaleChange={onLocaleChange} />
}

function CodeSignIn({ signUpHref, destination = '/' }: Props) {
  const router = useRouter()
  const onLocaleChange = useVisitorLocale()
  const [step, setStep] = useState<CodeStep>('email')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<SignInStatus | 'resent'>('idle')

  // An unknown email reaches the code step too, so the screen never tells who has an account.
  async function ask(address: string, again = false) {
    setStatus('submitting')
    const form = new FormData()
    form.set('email', address)
    const result = await requestCodeAction(form)
    if (!result.success) return setStatus(result.error === 'unavailable' ? 'unavailable' : 'error')
    setEmail(address)
    setStep('code')
    setStatus(again ? 'resent' : 'idle')
  }

  async function submit(form: FormData) {
    if (step === 'email') return ask(String(form.get('email') ?? ''))
    setStatus('submitting')
    form.set('email', email)
    const result = await verifyCodeAction(form)
    if (result.success) return router.replace(result.data.needsSetup ? '/set-password' : destination)
    if (result.error === 'forbidden') return router.replace('/access-lost')
    setStatus(result.error === 'unavailable' ? 'unavailable' : 'error')
  }

  return (
    <SignInCodeForm
      step={step}
      email={email}
      status={status}
      signUpHref={signUpHref}
      onLocaleChange={onLocaleChange}
      onSubmit={submit}
      onResend={() => ask(email, true)}
      onChangeEmail={() => {
        setStep('email')
        setStatus('idle')
      }}
    />
  )
}
