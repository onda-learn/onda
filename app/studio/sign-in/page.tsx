import { SignInCodeForm, SignInForm, type CodeStep, type SignInStatus } from '@/features/access/components/sign-in-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'

const STATUS: Partial<Record<StateOf<'sign-in'>, SignInStatus>> = {
  form: 'idle',
  submitting: 'submitting',
  error: 'error',
  unavailable: 'unavailable',
}

// The code sign-in states: the step the screen is on and its status.
const CODE: Partial<Record<StateOf<'sign-in'>, [CodeStep, SignInStatus | 'resent']>> = {
  'code-email': ['email', 'idle'],
  'code-email-error': ['email', 'error'],
  code: ['code', 'idle'],
  'code-error': ['code', 'error'],
  'code-resent': ['code', 'resent'],
  'code-unavailable': ['code', 'unavailable'],
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('sign-in'), (await searchParams).state)
  const code = CODE[state]
  return (
    <ScreenShell>
      {code ? (
        <SignInCodeForm step={code[0]} email="lan@example.com" status={code[1]} />
      ) : (
        <SignInForm status={STATUS[state] ?? 'idle'} />
      )}
    </ScreenShell>
  )
}
