import { CourseMapView, CourseNotFound } from '@/features/learning/components/course-map'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { description, finished, midway } from './_data/maps'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('course-map'), (await searchParams).state)
  const title = 'Everyday conversations'
  return (
    <ScreenShell exitHref="/studio/lessons">
      {state === 'not-found' && <CourseNotFound />}
      {state === 'complete' && <CourseMapView title={title} description={description} theme="space" map={finished} />}
      {(state === 'space' || state === 'islands' || state === 'mountains') && (
        <CourseMapView title={title} description={description} theme={state} map={midway} />
      )}
    </ScreenShell>
  )
}
