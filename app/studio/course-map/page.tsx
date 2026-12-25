import { CourseMapView, CourseNotFound } from '@/features/learning/components/course-map'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import type { Theme } from '@/features/learning/theme'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { oceans } from '../ocean/_data/oceans'
import { statesOf } from '../screens'
import { finished, longMidway, midway, midwayFrom } from './_data/maps'

// The header counters are the home mock's numbers, so the two screens agree.
const { stars, streak } = oceans.small

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('course-map'), (await searchParams).state)
  const view = (
    theme: Theme,
    map: typeof midway,
    more: { travelFrom?: string; showStage?: boolean; quizHref?: string } = {},
  ) => (
    <CourseMapView
      title="Everyday conversations"
      theme={theme}
      treasureHref={map.complete ? '/studio/course-treasure' : null}
      map={map}
      counters={{ stars, streak }}
      links={{ home: '/studio/home', lessons: '/studio/lessons' }}
      {...more}
    />
  )
  if (state === 'not-found') {
    return (
      <ScreenShell exitHref="/studio/lessons">
        <CourseNotFound lessonsHref="/studio/lessons" />
      </ScreenShell>
    )
  }
  if (state === 'complete') return view('space', finished, { quizHref: '/studio/course-quiz' })
  if (state === 'long') return view('islands', longMidway)
  // The stage card as a dialog on a phone (it is always in the left column on a wide screen), and the marker on its way from the last finished stop.
  if (state === 'stage') return view('islands', midway, { showStage: true })
  if (state === 'travel') return view('space', midway, { travelFrom: midwayFrom })
  return view(state, midway)
}
