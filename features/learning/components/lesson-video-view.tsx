import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { ActivityProgress } from './activity-progress'
import { PrivacyNotice } from './privacy-notice'
import { VideoSlot, type VideoSlotState } from './video-slot'

export type VideoLesson = {
  lectureTitle: string
  lessonTitle: string
  videoTitle: string
  hint: string
  activityIndex: number
  activityCount: number
}

// The quiz action stays visible on every video state (AD-9).
export function LessonVideoView({ lesson, state, quizHref }: { lesson: VideoLesson; state: VideoSlotState; quizHref: string }) {
  const t = useTranslations('lesson')
  return (
    <>
      <ActivityProgress current={lesson.activityIndex} total={lesson.activityCount} />
      <ScreenHeading tag={lesson.lectureTitle} title={lesson.lessonTitle} />
      <VideoSlot title={lesson.videoTitle} state={state} />
      <div className="mt-5 flex flex-col gap-4">
        {state === 'loading' && <StateNotice>{t('loading')}</StateNotice>}
        {state === 'error' && <StateNotice tone="error" alert>{t('error')}</StateNotice>}
        {state === 'ready' && (
          <>
            <StateNotice title={t('hintTitle')}>{lesson.hint}</StateNotice>
            <p className="text-sm leading-relaxed text-muted">{t('afterVideo')}</p>
          </>
        )}
        <PrivacyNotice />
      </div>
      <Footer>
        {state === 'error' ? (
          <>
            <PrimaryAction>{t('retry')}</PrimaryAction>
            <QuietAction href={quizHref}>{t('startQuiz')}</QuietAction>
          </>
        ) : (
          <PrimaryAction href={quizHref}>{t('startQuiz')} →</PrimaryAction>
        )}
      </Footer>
    </>
  )
}
