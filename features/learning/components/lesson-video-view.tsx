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
  activityOptional?: boolean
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

// On a wide, low screen a full-width video would push the captions behind the pinned action. The label and the
// optional line take room too.
function widthBesideCaptions({ activityTitle, activityDescription, activityOptional }: VideoLesson) {
  const labelled = Boolean(activityTitle || activityDescription)
  if (labelled && activityOptional) return 'wide:mx-auto wide:w-full wide:max-w-[max(20rem,calc((100dvh-30rem)*16/9))]'
  return labelled || activityOptional
    ? 'wide:mx-auto wide:w-full wide:max-w-[max(20rem,calc((100dvh-28rem)*16/9))]'
    : 'wide:mx-auto wide:w-full wide:max-w-[max(20rem,calc((100dvh-24rem)*16/9))]'
}

// The way on, which names what is left. None while this video is all that is left.
function Onward({ href, left }: { href?: string; left?: Left }) {
  const t = useTranslations('lesson')
  const tq = useTranslations('quiz')
  if (!href || left?.here) return null
  return <PrimaryAction href={href}>{left ? t(finishKey[left.kind]) : tq('continue')} →</PrimaryAction>
}

// While the video plays: the quiz after it, unless that is done or there is none.
function PlayingActions({
  quizHref,
  quizDone,
  watched,
  left,
  playNextHref,
}: {
  quizHref?: string
  quizDone: boolean
  watched: boolean
  left?: Left
  playNextHref?: string
}) {
  const t = useTranslations('lesson')
  if (!quizHref) return <Onward href={playNextHref} left={left} />
  if (!quizDone) return <PrimaryAction href={quizHref}>{t('startQuiz')} →</PrimaryAction>
  return (
    <>
      {watched && <Onward href={playNextHref} left={left} />}
      <QuietAction href={quizHref}>{t('redoQuiz')}</QuietAction>
    </>
  )
}

// Leaves an optional video when no other button leads on: it failed, or only a finished quiz follows.
function SkipVideo({
  href,
  state,
  quizHref,
  onlyDoneQuiz,
}: {
  href?: string
  state: VideoViewState
  quizHref?: string
  onlyDoneQuiz: boolean
}) {
  const t = useTranslations('lesson')
  const failed = state === 'error' || state === 'save-failed'
  const stuck = failed ? href !== quizHref : state !== 'ended' && onlyDoneQuiz
  if (!href || !stuck) return null
  return <QuietAction href={href}>{t('skipOptional')}</QuietAction>
}

// The pinned actions of each video state.
function VideoActions({
  state,
  quizHref,
  quizDone,
  watched,
  left,
  playNextHref,
  skipHref,
  reviewHref,
  onRetry,
  onRetrySave,
}: {
  state: VideoViewState
  quizHref?: string
  quizDone: boolean
  watched: boolean
  left?: Left
  playNextHref?: string
  skipHref?: string
  reviewHref?: string
  onRetry?: () => void
  onRetrySave?: () => void
}) {
  const t = useTranslations('lesson')
  const tq = useTranslations('quiz')
  const td = useTranslations('dailyReview')
  const quizLabel = quizDone ? t('redoQuiz') : t('startQuiz')
  const quiz = quizHref && <QuietAction href={quizHref}>{quizLabel}</QuietAction>
  const playing = state === 'ready' || state === 'loading'
  // Nothing leads on while this video is all that is left.
  if (playing && !quizHref && left?.here && !reviewHref) return null
  return (
    <Footer pinned>
      {state === 'error' && (
        <>
          <PrimaryAction onClick={onRetry}>{t('retry')}</PrimaryAction>
          {quiz}
        </>
      )}
      {state === 'save-failed' && (
        <>
          <PrimaryAction onClick={onRetrySave}>{tq('retrySave')}</PrimaryAction>
          {quiz}
        </>
      )}
      {state === 'ended' && playNextHref && (
        <>
          <PrimaryAction href={playNextHref}>{t('playNext')} →</PrimaryAction>
          {quiz}
        </>
      )}
      {playing && (
        <PlayingActions
          quizHref={quizHref}
          quizDone={quizDone}
          watched={watched}
          left={left}
          playNextHref={playNextHref}
        />
      )}
      <SkipVideo href={skipHref} state={state} quizHref={quizHref} onlyDoneQuiz={quizDone && !watched} />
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
  // Undefined when no quiz follows: the action goes on instead.
  quizHref?: string
  // Every quiz after this video is complete and the video is not, so a quiz is no longer the main action.
  quizDone?: boolean
  // The server confirmed this video as watched while it still plays.
  watched?: boolean
  // What is left, when the summary is next. It takes the place of Continue.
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
      <ActivityLabel
        title={lesson.activityTitle}
        description={lesson.activityDescription}
        isOptional={lesson.activityOptional}
      />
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
        skipHref={lesson.activityOptional ? playNextHref : undefined}
        reviewHref={reviewHref}
        onRetry={onRetry}
        onRetrySave={onRetrySave}
      />
    </>
  )
}
