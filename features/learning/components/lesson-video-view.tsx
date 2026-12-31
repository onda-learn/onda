import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { ActivityLabel } from './activity-label'
import { ActivityProgress } from './activity-progress'
import { finishKey, type Left } from '@/features/learning/resume'
import { VideoSlot, type VideoSlotState } from './video-slot'

export type VideoLesson = {
  lessonTitle: string
  videoTitle: string
  hint?: string
  activityIndex: number
  activityCount: number
  // Which activities the server confirmed, and where each segment of the bar leads.
  completed?: boolean[]
  activityHrefs?: string[]
  // The optional label of the activity in view, and each activity's title for its segment of the bar.
  activityTitle?: string | null
  activityDescription?: string | null
  activityTitles?: (string | null)[]
}

// `ended` and `save-failed` follow a video that ran to its end: the first once the server confirmed the save.
export type VideoViewState = VideoSlotState | 'ended' | 'save-failed'

const SLOT: Record<VideoViewState, VideoSlotState> = {
  ready: 'ready',
  loading: 'loading',
  error: 'error',
  ended: 'ready',
  'save-failed': 'ready',
}

// On a wide, low screen a full-width video would push the captions behind the pinned action. A label takes room too.
const widthBesideCaptions = ({ activityTitle, activityDescription }: VideoLesson) =>
  activityTitle || activityDescription
    ? 'wide:mx-auto wide:w-full wide:max-w-[max(20rem,calc((100dvh-28rem)*16/9))]'
    : 'wide:mx-auto wide:w-full wide:max-w-[max(20rem,calc((100dvh-24rem)*16/9))]'

// The pinned actions of each video state.
function VideoActions({
  state,
  quizHref,
  quizDone,
  watched,
  left,
  playNextHref,
  reviewHref,
  onRetry,
  onRetrySave,
}: {
  state: VideoViewState
  quizHref: string
  quizDone: boolean
  watched: boolean
  left?: Left
  playNextHref?: string
  reviewHref?: string
  onRetry?: () => void
  onRetrySave?: () => void
}) {
  const t = useTranslations('lesson')
  const tq = useTranslations('quiz')
  const td = useTranslations('dailyReview')
  const quizLabel = quizDone ? t('redoQuiz') : t('startQuiz')
  return (
    <Footer pinned>
      {state === 'error' && (
        <>
          <PrimaryAction onClick={onRetry}>{t('retry')}</PrimaryAction>
          <QuietAction href={quizHref}>{quizLabel}</QuietAction>
        </>
      )}
      {state === 'save-failed' && (
        <>
          <PrimaryAction onClick={onRetrySave}>{tq('retrySave')}</PrimaryAction>
          <QuietAction href={quizHref}>{quizLabel}</QuietAction>
        </>
      )}
      {state === 'ended' && playNextHref && (
        <>
          <PrimaryAction href={playNextHref}>{t('playNext')} →</PrimaryAction>
          <QuietAction href={quizHref}>{quizLabel}</QuietAction>
        </>
      )}
      {(state === 'ready' || state === 'loading') &&
        (quizDone ? (
          <>
            {watched && playNextHref && (
              <PrimaryAction href={playNextHref}>{left ? t(finishKey[left.kind]) : tq('continue')} →</PrimaryAction>
            )}
            <QuietAction href={quizHref}>{quizLabel}</QuietAction>
          </>
        ) : (
          <PrimaryAction href={quizHref}>{quizLabel} →</PrimaryAction>
        ))}
      {reviewHref && <QuietAction href={reviewHref}>{td('backToReview')}</QuietAction>}
    </Footer>
  )
}

// The quiz action stays visible on every video state (AD-9).
export function LessonVideoView({
  lesson,
  state,
  quizHref,
  quizDone = false,
  watched = false,
  left,
  playNextHref,
  reviewHref,
  children,
  captions,
  companion,
  onRetry,
  onRetrySave,
}: {
  lesson: VideoLesson
  state: VideoViewState
  quizHref: string
  // Every quiz after this video is complete and the video is not, so a quiz is no longer the main action.
  quizDone?: boolean
  // The server confirmed this video as watched while it still plays.
  watched?: boolean
  // What is left once this video is complete. It takes the place of Continue.
  left?: Left
  playNextHref?: string
  // Set when the learner came from the daily review: the way back to it.
  reviewHref?: string
  children?: React.ReactNode
  // What the video is saying. Undefined for a Video without captions, false while they wait for the player: the frame then already has its final width.
  captions?: React.ReactNode
  // The invitation to Mây, when the installation has a model configured.
  companion?: React.ReactNode
  onRetry?: () => void
  onRetrySave?: () => void
}) {
  const t = useTranslations('lesson')
  const tq = useTranslations('quiz')
  return (
    <>
      <ActivityProgress
        current={lesson.activityIndex}
        total={lesson.activityCount}
        completed={lesson.completed}
        hrefs={lesson.activityHrefs}
        titles={lesson.activityTitles}
      />
      <ScreenHeading title={lesson.lessonTitle} />
      <ActivityLabel title={lesson.activityTitle} description={lesson.activityDescription} />
      <div className={captions === undefined ? undefined : widthBesideCaptions(lesson)}>
        <VideoSlot title={lesson.videoTitle} state={SLOT[state]}>
          {children}
        </VideoSlot>
      </div>
      {captions}
      <div className="mt-5 flex flex-col gap-4">
        {state === 'loading' && <StateNotice>{t('loading')}</StateNotice>}
        {state === 'error' && (
          <StateNotice tone="error" alert>
            {t('error')}
          </StateNotice>
        )}
        {state === 'save-failed' && (
          <StateNotice tone="error" alert>
            {tq('saveFailed')}
          </StateNotice>
        )}
        {state === 'ready' && lesson.hint && <StateNotice>{lesson.hint}</StateNotice>}
      </div>
      {companion && <div className="mt-4">{companion}</div>}
      <VideoActions
        state={state}
        quizHref={quizHref}
        quizDone={quizDone}
        watched={watched}
        left={left}
        playNextHref={playNextHref}
        reviewHref={reviewHref}
        onRetry={onRetry}
        onRetrySave={onRetrySave}
      />
    </>
  )
}
