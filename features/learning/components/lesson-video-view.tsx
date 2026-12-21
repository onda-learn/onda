import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { ActivityProgress } from './activity-progress'
import { PrivacyNotice } from './privacy-notice'
import { VideoSlot, type VideoSlotState } from './video-slot'

export type VideoLesson = {
  // A preview saves nothing, so it says nothing about saved progress.
  preview?: boolean
  lectureTitle?: string
  lessonTitle: string
  videoTitle: string
  hint?: string
  activityIndex: number
  activityCount: number
  // Which activities the server confirmed, and where each segment of the bar leads.
  completed?: boolean[]
  activityHrefs?: string[]
}

// `ended` and `save-failed` follow a video that ran to its end: the first once the server confirmed the save.
export type VideoViewState = VideoSlotState | 'ended' | 'save-failed'

const SLOT: Record<VideoViewState, VideoSlotState> = { ready: 'ready', loading: 'loading', error: 'error', ended: 'ready', 'save-failed': 'ready' }

// The quiz action stays visible on every video state (AD-9).
export function LessonVideoView({
  lesson,
  state,
  quizHref,
  playNextHref,
  children,
  onRetry,
  onRetrySave,
}: {
  lesson: VideoLesson
  state: VideoViewState
  quizHref: string
  playNextHref?: string
  children?: React.ReactNode
  onRetry?: () => void
  onRetrySave?: () => void
}) {
  const t = useTranslations('lesson')
  const tq = useTranslations('quiz')
  return (
    <>
      <ActivityProgress current={lesson.activityIndex} total={lesson.activityCount} completed={lesson.completed} hrefs={lesson.activityHrefs} />
      <ScreenHeading tag={lesson.lectureTitle} title={lesson.lessonTitle} />
      <VideoSlot title={lesson.videoTitle} state={SLOT[state]}>{children}</VideoSlot>
      <div className="mt-5 flex flex-col gap-4">
        {state === 'loading' && <StateNotice>{t('loading')}</StateNotice>}
        {state === 'error' && <StateNotice tone="error" alert>{t('error')}</StateNotice>}
        {state === 'ended' && <StateNotice tone="success">{t('ended')}</StateNotice>}
        {state === 'save-failed' && <StateNotice tone="error" alert>{tq('saveFailed')}</StateNotice>}
        {state === 'ready' && (
          <>
            {lesson.hint && <StateNotice title={t('hintTitle')}>{lesson.hint}</StateNotice>}
            <p className="text-support leading-relaxed text-muted">{t('afterVideo')}</p>
          </>
        )}
        {!lesson.preview && <PrivacyNotice />}
      </div>
      <Footer pinned>
        {state === 'error' && (
          <>
            <PrimaryAction onClick={onRetry}>{t('retry')}</PrimaryAction>
            <QuietAction href={quizHref}>{t('startQuiz')}</QuietAction>
          </>
        )}
        {state === 'save-failed' && (
          <>
            <PrimaryAction onClick={onRetrySave}>{tq('retrySave')}</PrimaryAction>
            <QuietAction href={quizHref}>{t('startQuiz')}</QuietAction>
          </>
        )}
        {state === 'ended' && playNextHref && (
          <>
            <PrimaryAction href={playNextHref}>{t('playNext')} →</PrimaryAction>
            <QuietAction href={quizHref}>{t('startQuiz')}</QuietAction>
          </>
        )}
        {(state === 'ready' || state === 'loading') && <PrimaryAction href={quizHref}>{t('startQuiz')} →</PrimaryAction>}
      </Footer>
    </>
  )
}
