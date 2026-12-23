import { LessonList } from '@/features/learning/components/lesson-list'
import { LessonSearchList } from '@/features/learning/components/lesson-search-list'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { courses, otherLessons } from './_data/courses'
import { flat } from './_data/flat'

// The Lessons tab. `courses` and `empty` are the grouped list the app builds today. The others are the new shape:
// one flat, searchable list; each lesson names the courses that hold it. `no-match` starts with a search nothing matches.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lessons'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'lessons', base: '/studio' }} width="wide">
      {state === 'courses' || state === 'empty' ? (
        <LessonList courses={state === 'empty' ? [] : courses} otherLessons={state === 'empty' ? [] : otherLessons} />
      ) : (
        <LessonSearchList lessons={state === 'none' ? [] : flat} initialQuery={state === 'no-match' ? 'zzz' : ''} />
      )}
    </ScreenShell>
  )
}
