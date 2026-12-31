'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { useMay } from '@/features/companion/components/may-provider'
import { completeActivityAction, renewVideoUrlAction } from '@/features/learning/actions/learning-mutation-actions'
import type { Captions } from '@/features/learning/captions'
import { LessonCaptions } from '@/features/learning/components/lesson-captions'
import {
  LessonVideoView,
  type VideoLesson,
  type VideoViewState,
} from '@/features/learning/components/lesson-video-view'
import { VideoPlayer } from '@/features/learning/components/video-player'
import { mayRenew, watchedEnough } from '@/features/learning/services/video-source'
import type { Left } from '@/features/learning/resume'
import { useCaptions } from '@/features/learning/use-captions'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import { fail, type Result } from '@/server/result'

type Props = {
  lesson: VideoLesson
  url: string | null
  // The link was signed by the server for an uploaded video, so it can be renewed.
  signed?: boolean
  activityId: string
  captions: Captions
  // Undefined when no quiz follows.
  quizHref?: string
  // Where the activity after this one is. A video that ends before a quiz opens it at once;
  // before another video it offers to play it (E01-REQ-05.1, 06.1).
  nextHref: string
  nextIsVideo: boolean
  // What is left once this video is complete, and while it is not, when the summary is next.
  finish?: { complete?: Left; incomplete?: Left }
  // Every quiz after this video is complete and the video is not.
  quizDone?: boolean
  // Set when the learner came from the daily review.
  reviewHref?: string
}

// The playback time arrives several times a second, so a failed save at 90% waits before the next one.
const SAVE_AGAIN_MS = 10_000

async function saveCompletion(activityId: string): Promise<Result<{ saved: boolean }>> {
  try {
    return await completeActivityAction(activityId)
  } catch {
    return fail('unavailable')
  }
}

export function LessonVideoActivity({
  lesson,
  url: first,
  signed = false,
  activityId,
  captions,
  quizHref: quizHrefNow,
  nextHref: nextHrefNow,
  nextIsVideo: nextIsVideoNow,
  quizDone: quizDoneNow,
  finish: finishNow,
  reviewHref,
}: Props) {
  // They stay as they were when the video opened: the page can render again after the save at 90%, as a repeat.
  const [{ quizHref, nextHref, nextIsVideo, quizDone, finish: whatIsLeft }] = useState({
    quizHref: quizHrefNow,
    nextHref: nextHrefNow,
    nextIsVideo: nextIsVideoNow,
    quizDone: quizDoneNow,
    finish: finishNow,
  })
  // The save at 90%, and whether the server confirmed it.
  const early = useRef<Promise<boolean> | null>(null)
  const [watched, setWatched] = useState(false)
  const router = useRouter()
  const leave = useLearningFailure()
  const [state, setState] = useState<VideoViewState>('loading')
  const [attempt, setAttempt] = useState(0)
  const media = useRef<HTMLVideoElement>(null)
  const [url, setUrl] = useState(first)
  // How many times this video asked for a new link since it last played, and where it stopped.
  const renewals = useRef(0)
  const resumeAt = useRef(0)
  const may = useMay()
  const caption = useCaptions(captions)

  // `ready` also fires at the start of a load that then fails, so only a video with its metadata counts as played.
  const onReady = useCallback(() => {
    const element = media.current
    if (element && element.readyState >= 1) {
      renewals.current = 0
      if (resumeAt.current > 0) element.currentTime = resumeAt.current
      resumeAt.current = 0
    }
    setState((s) => (s === 'loading' ? 'ready' : s))
  }, [])
  // An uploaded video whose link ran out asks the server for a new one, once, and goes on from where it stopped (ADR-0013 decision 9).
  const onError = useCallback(async () => {
    if (!mayRenew(signed, renewals.current)) return setState('error')
    renewals.current += 1
    resumeAt.current = media.current?.currentTime ?? resumeAt.current
    const renewed = await renewVideoUrlAction(activityId).catch(() => null)
    if (!renewed?.success) return setState('error')
    setUrl(renewed.data.url)
    setState('loading')
    setAttempt((a) => a + 1)
  }, [signed, activityId])

  // An MP4 is a plain video element in the server's HTML. It can load before React listens, and then `ready` never comes.
  useEffect(() => {
    if ((media.current?.readyState ?? 0) >= HTMLMediaElement.HAVE_METADATA) onReady()
  }, [onReady])

  // Progress counts only after the server confirms it (E01-REQ-12.3). A failed save keeps the video complete in the browser only.
  const finish = useCallback(async () => {
    if (!(await early.current)) {
      const saved = await saveCompletion(activityId)
      if (!saved.success) {
        if (!leave(saved.error)) setState('save-failed')
        return
      }
    }
    if (nextIsVideo) setState('ended')
    else router.push(nextHref)
  }, [activityId, nextHref, nextIsVideo, router, leave])

  // At 90% the video counts, silently, and plays on. A failed save is sent again as the video plays, and at its end.
  const { onTime: captionTime } = caption
  const onTime = useCallback(
    (seconds: number, duration?: number) => {
      captionTime(seconds)
      if (early.current || !watchedEnough(seconds, duration)) return
      early.current = saveCompletion(activityId).then((saved) => {
        if (saved.success) setWatched(true)
        else setTimeout(() => (early.current = null), SAVE_AGAIN_MS)
        return saved.success
      })
    },
    [activityId, captionTime],
  )

  const retry = () => {
    renewals.current = 0
    caption.reset()
    setState('loading')
    setAttempt((a) => a + 1)
  }

  const captionArea =
    captions.tracks.length === 0
      ? undefined
      : state !== 'loading' &&
        state !== 'error' && (
          <LessonCaptions
            languages={captions.tracks.map((c) => c.language)}
            language={caption.language}
            text={caption.text}
            onChoose={caption.choose}
          />
        )

  return (
    <LessonVideoView
      lesson={lesson}
      state={state}
      quizHref={quizHref}
      quizDone={quizDone}
      watched={watched}
      left={watched ? whatIsLeft?.complete : whatIsLeft?.incomplete}
      playNextHref={nextHref}
      reviewHref={reviewHref}
      captions={captionArea}
      companion={may && <LessonMay step="video" activityId={activityId} media={media} />}
      onRetry={retry}
      onRetrySave={finish}
    >
      <VideoPlayer
        key={attempt}
        mediaRef={media}
        url={url}
        signed={signed}
        onReady={onReady}
        onEnded={finish}
        onError={onError}
        onTime={onTime}
      />
    </LessonVideoView>
  )
}
