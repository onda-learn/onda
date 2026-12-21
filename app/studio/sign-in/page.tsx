import { SignInForm, type SignInStatus } from '@/features/access/components/sign-in-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'

const STATUS: Record<StateOf<'sign-in'>, SignInStatus> = {
  form: 'idle',
  submitting: 'submitting',
  error: 'error',
  unavailable: 'unavailable',
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('sign-in'), (await searchParams).state)
  return (
    <ScreenShell>
      <SignInForm status={STATUS[state]} />
    </ScreenShell>
  )
}
