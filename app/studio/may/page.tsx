import { getFormatter, getTranslations } from 'next-intl/server'
import { dayLineWith } from '@/features/companion/day-line'
import { DECLINED_KEY, homeItems } from '@/features/companion/conversation'
import { quickChoices } from '@/features/companion/quick-choices'
import { HomeView } from '@/features/learning/components/home-view'
import { chooseKeepLearning } from '@/features/learning/services/choose-keep-learning'
import { MayChat } from '@/features/companion/components/may-chat'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { lesson } from '../video/_data/lesson'
import { courses, otherLessons } from '../lessons/_data/courses'
import { oceans } from '../ocean/_data/oceans'
import { MayCorner } from '@/features/companion/components/may-control'
import { MockHomeMay } from '../_lib/mock-home-may'
import { MyOceanView } from '@/features/ocean/components/my-ocean-view'
import { ReviewListView } from '@/features/learning/components/review-list-view'
import { ProfileForm } from '@/features/access/components/profile-form'
import { reviewLessons } from '../review/_data/review'
import { LESSON, mocks, storedMocks, VIDEO_PLACE } from './_data/may'

// The conversation opens over the video step, as a learner meets it. Closing it shows the lesson and its invitation.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('may'), (await searchParams).state)
  const t = await getTranslations('companion')
  // The conversation outside lessons, built by the same thread code as the app, over messages as the server stores them.
  if (state in storedMocks) {
    const stored = storedMocks[state as keyof typeof storedMocks]
    const format = await getFormatter()
    const items = homeItems(stored.messages, {
      declined: () => '',
      timeZone: 'UTC',
      dayLine: dayLineWith({ t, format }, 'UTC'),
      earlier: stored.earlier,
      live: stored.live,
    })
    const entry = (
      <MockHomeMay
        key={state}
        defaultOpen={!stored.closed}
        skip={stored.skip}
        items={items}
        status={stored.status}
        returnTo={stored.returnTo}
        initialDraft={stored.draft}
        older={stored.earlier ? { hasMore: true, loading: !!stored.loading } : undefined}
      />
    )
    if (stored.behind === 'ocean') {
      return (
        <ScreenShell nav={{ current: 'home', base: '/studio' }} width="wide">
          <MayCorner>{entry}</MayCorner>
          <MyOceanView
            view={oceans.small}
            homeHref="/studio/home"
            avatar="turtle"
            displayName="Lan"
            members={{ href: '/studio/members', faces: [] }}
          />
        </ScreenShell>
      )
    }
    if (stored.behind === 'review') {
      return (
        <ScreenShell nav={{ current: 'home', base: '/studio' }}>
          <MayCorner>{entry}</MayCorner>
          <ReviewListView lessons={reviewLessons} lessonsHref="/studio/lessons" dailyHref="/studio/daily-review" />
        </ScreenShell>
      )
    }
    if (stored.behind === 'profile') {
      return (
        <ScreenShell nav={{ base: '/studio' }}>
          <MayCorner>{entry}</MayCorner>
          <ProfileForm
            status="idle"
            displayName="Lan"
            nickname={null}
            avatar={null}
            avatarError={false}
            languageHref="/studio/language"
            privacyHref="/studio/privacy"
          />
        </ScreenShell>
      )
    }
    return (
      <ScreenShell nav={{ current: 'home', base: '/studio' }} width="wide">
        <HomeView
          ocean={oceans.small}
          avatar="turtle"
          displayName="Lan"
          target={chooseKeepLearning({ courses, otherLessons }, null)}
          courses={courses}
          hasLessons
          links={{
            ocean: '/studio/ocean',
            lessons: '/studio/lessons',
            profile: '/studio/profile',
            reviewList: '/studio/review',
          }}
          may={entry}
        />
      </ScreenShell>
    )
  }
  const mock = mocks[state as keyof typeof mocks]
  const items = mock.declined
    ? mock.items.map((item, i) =>
        i === mock.items.length - 1 && item.kind === 'may' ? { ...item, text: t(DECLINED_KEY[mock.declined!]) } : item,
      )
    : mock.items
  const { status, draft } = mock
  // The home page, with the conversation open over it. It has no lesson and no card.
  if (state === 'home') {
    return (
      <ScreenShell nav={{ current: 'home', base: '/studio' }} width="wide">
        <HomeView
          ocean={oceans.small}
          avatar="turtle"
          displayName="Lan"
          target={chooseKeepLearning({ courses, otherLessons }, null)}
          courses={courses}
          hasLessons
          links={{
            ocean: '/studio/ocean',
            lessons: '/studio/lessons',
            profile: '/studio/profile',
            reviewList: '/studio/review',
          }}
          may={<MockHomeMay key={state} defaultOpen items={items} status={status} />}
        />
      </ScreenShell>
    )
  }
  return (
    <ScreenShell exitHref="/studio/lessons" width="media">
      <LessonVideoView
        lesson={lesson}
        state="ready"
        quizHref="/studio/quiz"
        companion={
          <MayChat
            key={state}
            defaultOpen
            choices={quickChoices({ step: 'video', asked: 'explain', transcript: true })}
            lesson={LESSON}
            place={VIDEO_PLACE}
            items={items}
            status={status}
            initialDraft={draft}
          />
        }
      />
    </ScreenShell>
  )
}
