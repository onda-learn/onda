import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { MockLessons } from './mock-lessons'

// The Lessons tab: one flat, searchable list; each lesson names the courses that hold it.
// `no-match` starts with a search nothing matches.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lessons'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'lessons', base: '/studio' }} width="wide">
      <MockLessons key={state} state={state} />
    </ScreenShell>
  )
}
