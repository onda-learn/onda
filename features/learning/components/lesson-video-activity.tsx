'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { useMay } from '@/features/companion/components/may-provider'
import { completeActivityAction } from '@/features/learning/actions/learning-mutation-actions'
import { LessonVideoView, type VideoLesson, type VideoViewState } from '@/features/learning/components/lesson-video-view'
import { VideoPlayer } from '@/features/learning/components/video-player'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import { fail, type Result } from '@/server/result'

type Props = {
  lesson: VideoLesson
  url: string | null
  activityId: string
  quizHref: string
  // Where the activity after this one is. A video that ends before a quiz opens it at once;
  // before another video it offers to play it (E01-REQ-05.1, 06.1).
  nextHref: string
  nextIsVideo: boolean
  // Set when the learner came from the daily review.
  reviewHref?: string
}

async function saveCompletion(activityId: string): Promise<Result<{ saved: boolean }>> {
  try {
    return await completeActivityAction(activityId)
  } catch {
    return fail('unavailable')
  }
}

export function LessonVideoActivity({ lesson, url, activityId, quizHref, nextHref, nextIsVideo, reviewHref }: Props) {
  const router = useRouter()
  const leave = useLearningFailure()
  const [state, setState] = useState<VideoViewState>('loading')
  const [attempt, setAttempt] = useState(0)
  const media = useRef<HTMLVideoElement>(null)
  const may = useMay()

  const onReady = useCallback(() => setState((s) => (s === 'loading' ? 'ready' : s)), [])
  const onError = useCallback(() => setState('error'), [])

  // Progress counts only after the server confirms it (E01-REQ-12.3). A failed save keeps the video complete in the browser only.
  const finish = useCallback(async () => {
    const saved = await saveCompletion(activityId)
    if (saved.success) {
      if (nextIsVideo) setState('ended')
      else router.push(nextHref)
      return
    }
    if (!leave(saved.error)) setState('save-failed')
  }, [activityId, nextHref, nextIsVideo, router, leave])

  const retry = () => {
    setState('loading')
    setAttempt((a) => a + 1)
  }

  return (
    <LessonVideoView lesson={lesson} state={state} quizHref={quizHref} playNextHref={nextHref} reviewHref={reviewHref} companion={may && <LessonMay step="video" activityId={activityId} media={media} />} onRetry={retry} onRetrySave={finish}>
      <VideoPlayer key={attempt} mediaRef={media} url={url} onReady={onReady} onEnded={finish} onError={onError} />
    </LessonVideoView>
  )
}
