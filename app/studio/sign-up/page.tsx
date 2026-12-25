import { SignInCodeForm, type SignInStatus } from '@/features/access/components/sign-in-form'
import { SignUpForm, type SignUpStatus } from '@/features/access/components/sign-up-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'

// The code step that follows sign-up on a code installation.
const CODE_STEP = {
  'sent-code': 'idle',
  'sent-code-submitting': 'submitting',
  'sent-code-error': 'error',
  'sent-code-resent': 'resent',
  'sent-code-unavailable': 'unavailable',
} satisfies Partial<Record<StateOf<'sign-up'>, SignInStatus | 'resent'>>

// Each status with the address in the field. A `code-` state is the same screen on a code installation.
const STATES: Record<Exclude<StateOf<'sign-up'>, keyof typeof CODE_STEP>, [SignUpStatus, string?]> = {
  idle: ['idle'],
  submitting: ['submitting', 'lan@example.com'],
  invalid: ['invalid', 'lan@'],
  refused: ['refused', 'lan@elsewhere.example'],
  unavailable: ['unavailable', 'lan@example.com'],
  'sent-password': ['sent', 'lan@example.com'],
  'code-idle': ['idle'],
  'code-submitting': ['submitting', 'lan@example.com'],
  'code-invalid': ['invalid', 'lan@'],
  'code-refused': ['refused', 'lan@elsewhere.example'],
  'code-unavailable': ['unavailable', 'lan@example.com'],
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('sign-up'), (await searchParams).state)
  if (state in CODE_STEP) {
    return (
      <ScreenShell>
        <SignInCodeForm
          step="code"
          email="lan@example.com"
          status={CODE_STEP[state as keyof typeof CODE_STEP]}
          fromSignUp
          changeEmailHref="/studio/sign-up?state=code-idle"
        />
      </ScreenShell>
    )
  }
  const [status, email] = STATES[state as keyof typeof STATES]
  const code = state.startsWith('code-')
  return (
    <ScreenShell>
      <SignUpForm
        method={code ? 'otp' : 'password'}
        status={status}
        email={email}
        signInHref={code ? '/studio/sign-in?state=code-email' : '/studio/sign-in'}
        changeEmailHref="/studio/sign-up"
      />
    </ScreenShell>
  )
}
