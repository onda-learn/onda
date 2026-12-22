import { quickChoices } from '@/features/companion/quick-choices'
import { MayChat } from '@/features/companion/components/may-chat'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { lesson } from '../video/_data/lesson'
import { LESSON, mocks, VIDEO_PLACE } from './_data/may'

// The conversation opens over the video step, as a learner meets it. Closing it shows the lesson and its invitation.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('may'), (await searchParams).state)
  const { items, status, draft } = mocks[state]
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
