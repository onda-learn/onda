import { HomeView } from '@/features/learning/components/home-view'
import { chooseKeepLearning } from '@/features/learning/services/choose-keep-learning'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { oceans } from '../ocean/_data/oceans'
import { statesOf } from '../screens'
import { courses, finishedCourses, finishedOtherLessons, otherLessons } from './_data/courses'

const links = { ocean: '/studio/ocean', review: '/studio/review', profile: '/studio/profile' }

// The home page: the compact reef, one keep-learning action, the list. `reef-failed` is the reef read failing.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lessons'), (await searchParams).state)
  const list = state === 'empty' ? { courses: [], otherLessons: [] } : state === 'all-done' ? { courses: finishedCourses, otherLessons: finishedOtherLessons } : { courses, otherLessons }
  const ocean = state === 'reef-failed' ? null : state === 'empty-reef' ? oceans.empty : oceans.small
  return (
    <ScreenShell>
      <HomeView ocean={ocean} avatar="turtle" displayName="Lan" target={chooseKeepLearning(list, null)} links={links} {...list} />
    </ScreenShell>
  )
}
