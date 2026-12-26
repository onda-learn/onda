import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { MockPair } from './mock-pair'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('pair'), (await searchParams).state)
  return (
    <ScreenShell nav={{ base: '/studio' }}>
      <MockPair key={state} initial={state} />
    </ScreenShell>
  )
}
