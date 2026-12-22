import { getTranslations } from 'next-intl/server'
import { DECLINED_KEY } from '@/features/companion/conversation'
import { quickChoices } from '@/features/companion/quick-choices'
import { MayHomeDialog } from '@/features/companion/components/may-home-dialog'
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
import { MayControl } from '@/features/companion/components/may-control'
import { LESSON, mocks, VIDEO_PLACE } from './_data/may'

// The conversation opens over the video step, as a learner meets it. Closing it shows the lesson and its invitation.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('may'), (await searchParams).state)
  const mock = mocks[state]
  const t = await getTranslations('companion')
  const items = mock.declined ? mock.items.map((item, i) => (i === mock.items.length - 1 && item.kind === 'may' ? { ...item, text: t(DECLINED_KEY[mock.declined!]) } : item)) : mock.items
  const { status, draft } = mock
  // The home page, with the conversation open over it. It has no lesson and no card.
  if (state === 'home') {
    return (
      <ScreenShell nav={{ current: 'home', base: '/studio' }} width="wide">
        <HomeView ocean={oceans.small} avatar="turtle" displayName="Lan" target={chooseKeepLearning({ courses, otherLessons }, null)} courses={courses} hasLessons links={{ ocean: '/studio/ocean', lessons: '/studio/lessons' }} may={<MayControl />} />
        <MayHomeDialog defaultOpen items={items} status={status} />
      </ScreenShell>
    )
  }
  return (
    <ScreenShell exitHref="/studio/lessons" width="media">
      <LessonVideoView
        lesson={lesson}
        state="ready"
        quizHref="/studio/quiz"
        companion={<MayChat key={state} defaultOpen choices={quickChoices({ step: 'video', asked: 'explain', transcript: true })} lesson={LESSON} place={VIDEO_PLACE} items={items} status={status} initialDraft={draft} />}
      />
    </ScreenShell>
  )
}
