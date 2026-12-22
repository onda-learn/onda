import { MayControl, MayCorner } from '@/features/companion/components/may-control'
import { ProfileForm, type ProfileStatus } from '@/features/access/components/profile-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'

const STATUS: Record<StateOf<'profile'>, ProfileStatus> = {
  form: 'idle',
  saving: 'saving',
  saved: 'saved',
  error: 'error',
  chosen: 'idle',
  'avatar-error': 'idle',
  may: 'idle',
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('profile'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'me', base: '/studio' }}>
      {state === 'may' && <MayCorner><MayControl /></MayCorner>}
      <ProfileForm status={STATUS[state]} displayName="Lan" nickname={null} avatar={state === 'chosen' ? 'turtle' : null} avatarError={state === 'avatar-error'} languageHref="/studio/language" privacyHref="/studio/privacy" />
    </ScreenShell>
  )
}
