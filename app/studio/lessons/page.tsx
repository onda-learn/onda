import { LessonList } from '@/features/learning/components/lesson-list'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { courses, otherLessons } from './_data/courses'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lessons'), (await searchParams).state)
  return (
    <ScreenShell>
      {state === 'empty' ? <LessonList courses={[]} otherLessons={[]} /> : <LessonList courses={courses} otherLessons={otherLessons} />}
    </ScreenShell>
  )
}
