import { MayChat } from '@/features/companion/components/may-chat'
import { LessonVideoView } from '@/features/learning/components/lesson-video-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { LESSON, opened, VIDEO_PLACE } from '../may/_data/may'
import { lesson } from './_data/lesson'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('video'), (await searchParams).state)
  return (
    <ScreenShell exitHref="/studio/lessons" width="media">
      <LessonVideoView
        lesson={lesson}
        state={state}
        quizHref="/studio/quiz"
        playNextHref="/studio/video"
        companion={state === 'ready' ? <MayChat lesson={LESSON} place={VIDEO_PLACE} items={opened(VIDEO_PLACE)} /> : undefined}
      />
    </ScreenShell>
  )
}
