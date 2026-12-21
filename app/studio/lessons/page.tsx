import { LessonList } from '@/features/learning/components/lesson-list'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { courses, otherLessons } from './_data/courses'

// The Lessons tab: the full grouped list and nothing else.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lessons'), (await searchParams).state)
  return (
    <ScreenShell nav={{ current: 'lessons', base: '/studio' }} width="wide">
      {state === 'empty' ? <LessonList courses={[]} otherLessons={[]} /> : <LessonList courses={courses} otherLessons={otherLessons} />}
    </ScreenShell>
  )
}
