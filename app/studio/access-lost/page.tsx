import { AccessLostView } from '@/features/access/components/access-lost-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('access-lost'), (await searchParams).state)
  return (
    <ScreenShell>
      {state === 'account' ? (
        <AccessLostView lost="account" backHref="/studio/sign-in" />
      ) : (
        <AccessLostView lost="lesson" backHref="/studio/lessons" />
      )}
    </ScreenShell>
  )
}
