import { ProfileForm, type ProfileStatus } from '@/features/access/components/profile-form'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'

const STATUS: Record<StateOf<'profile'>, ProfileStatus> = {
  form: 'idle',
  saving: 'saving',
  saved: 'saved',
  error: 'error',
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('profile'), (await searchParams).state)
  return (
    <ScreenShell exitHref="/studio/lessons">
      <ProfileForm status={STATUS[state]} displayName="Lan" nickname={null} languageHref="/studio/language" />
    </ScreenShell>
  )
}
