import { CourseMapView, CourseNotFound } from '@/features/learning/components/course-map'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import type { Theme } from '@/features/learning/theme'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { oceans } from '../ocean/_data/oceans'
import { statesOf } from '../screens'
import { finished, longMidway, midway } from './_data/maps'

// The header counters are the home mock's numbers, so the two screens agree.
const { stars, streak } = oceans.small

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('course-map'), (await searchParams).state)
  const view = (theme: Theme, map: typeof midway) => (
    <CourseMapView title="Everyday conversations" theme={theme} map={map} counters={{ stars, streak }} links={{ home: '/studio/home', lessons: '/studio/lessons' }} />
  )
  if (state === 'not-found') {
    return (
      <ScreenShell exitHref="/studio/lessons">
        <CourseNotFound />
      </ScreenShell>
    )
  }
  if (state === 'complete') return view('space', finished)
  if (state === 'long') return view('islands', longMidway)
  return view(state, midway)
}
