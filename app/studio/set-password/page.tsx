import { SetPasswordForm, type SetPasswordStatus } from '@/features/access/components/set-password-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'

const STATUS: Record<StateOf<'set-password'>, SetPasswordStatus> = {
  form: 'idle',
  recovery: 'idle',
  submitting: 'submitting',
  'name-error': 'name-error',
  'password-error': 'password-error',
  unavailable: 'unavailable',
  'expired-link': 'expired-link',
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('set-password'), (await searchParams).state)
  return (
    <ScreenShell>
      <SetPasswordForm status={STATUS[state]} recovery={state === 'recovery'} />
    </ScreenShell>
  )
}
