import { MockHomeMay } from '../_lib/mock-home-may'
import { HomeView } from '@/features/learning/components/home-view'
import { chooseKeepLearning } from '@/features/learning/services/choose-keep-learning'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { MockShare } from '../_lib/mock-share'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { oceans, onDay } from '../ocean/_data/oceans'
import { statesOf, type StateOf } from '../screens'
import { courses, finishedCourses, finishedOtherLessons, otherLessons } from '../lessons/_data/courses'
import { myCourses, featured } from './_data/my-courses'
import { longCourses, longName } from './_data/long-names'
import { reefTreasures } from '../ocean/_data/discoveries'

const links = {
  ocean: '/studio/ocean',
  lessons: '/studio/lessons',
  profile: '/studio/profile',
  reviewList: '/studio/review',
}

// The home page. The first four states differ by greeting; the others change what the card and the row hold.
// `reef-failed` is the reef read failing.
const SHOWS: Record<
  StateOf<'home'>,
  {
    ocean: (typeof oceans)[keyof typeof oceans] | null
    list: { courses: typeof courses; otherLessons: typeof otherLessons }
  }
> = {
  courses: { ocean: oceans.small, list: { courses, otherLessons } },
  plain: { ocean: { ...oceans.small, lastDay: oceans.small.today - 1 }, list: { courses, otherLessons } },
  back: { ocean: oceans.returning, list: { courses, otherLessons } },
  first: { ocean: oceans.empty, list: { courses, otherLessons } },
  empty: { ocean: oceans.empty, list: { courses: [], otherLessons: [] } },
  'all-done': { ocean: oceans.small, list: { courses: finishedCourses, otherLessons: finishedOtherLessons } },
  'no-courses': { ocean: oceans.small, list: { courses: [], otherLessons } },
  'reef-failed': { ocean: null, list: { courses, otherLessons } },
  'long-names': { ocean: oceans.small, list: { courses: longCourses, otherLessons: [] } },
  'second-island': { ocean: oceans.second, list: { courses, otherLessons } },
  // The row holds the learner's own courses: one with a cover, one with theme artwork. `no-courses` shows the row absent.
  featured: { ocean: oceans.small, list: { courses: myCourses, otherLessons } },
  'my-courses': { ocean: oceans.small, list: { courses: myCourses, otherLessons } },
  // Mây's picture is a control, as when a model is configured.
  may: { ocean: oceans.small, list: { courses, otherLessons } },
  // Items wait: the offer of today's review stands beside the keep-learning card.
  review: { ocean: oceans.small, list: { courses, otherLessons } },
  // "Share what you know" shows when a model is configured.
  share: { ocean: oceans.small, list: { courses, otherLessons } },
  // Found treasures lie on the reef floor.
  treasures: { ocean: oceans.small, list: { courses, otherLessons } },
  // One chest waits, or two.
  chest: { ocean: oceans.small, list: { courses, otherLessons } },
  chests: { ocean: oceans.small, list: { courses, otherLessons } },
}

const CHESTS: Partial<Record<StateOf<'home'>, React.ComponentProps<typeof HomeView>['chest']>> = {
  chest: { href: '/studio/course-treasure', title: courses[0]!.title },
  chests: { href: '/studio/ocean?state=collection#treasures', count: 2 },
}

export default async function Page({ searchParams }: StudioProps) {
  const { state: raw, day } = await searchParams
  const state = pickState(statesOf('home'), raw)
  const { ocean, list } = SHOWS[state]
  return (
    <ScreenShell nav={{ current: 'home', base: '/studio' }} width="wide">
      <HomeView
        ocean={ocean && onDay(ocean, day)}
        avatar="turtle"
        displayName={state === 'long-names' ? longName : 'Lan'}
        target={chooseKeepLearning(list, null)}
        courses={list.courses}
        featured={state === 'featured' ? featured : []}
        hasLessons={list.courses.length + list.otherLessons.length > 0}
        links={state === 'review' ? { ...links, review: '/studio/daily-review' } : links}
        share={state === 'share' ? <MockShare /> : undefined}
        may={state === 'may' ? <MockHomeMay returnTo="home" /> : undefined}
        treasures={state === 'treasures' ? reefTreasures : undefined}
        chest={CHESTS[state]}
      />
    </ScreenShell>
  )
}
