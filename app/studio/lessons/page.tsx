import { LessonSearchList } from '@/features/learning/components/lesson-search-list'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { flat } from './_data/flat'

// The Lessons tab: one flat, searchable list; each lesson names the courses that hold it.
// `no-match` starts with a search nothing matches.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lessons'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'lessons', base: '/studio' }} width="wide">
      <LessonSearchList lessons={state === 'none' ? [] : flat} initialQuery={state === 'no-match' ? 'zzz' : ''} />
    </ScreenShell>
  )
}
