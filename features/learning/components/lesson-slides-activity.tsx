'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { LessonMay } from '@/features/companion/components/lesson-may'
import { useMay } from '@/features/companion/components/may-provider'
import { completeActivityAction } from '@/features/learning/actions/learning-mutation-actions'
import { LessonSlidesView, type SlidesLesson } from '@/features/learning/components/lesson-slides-view'
import type { Left } from '@/features/learning/resume'
import { useLearningFailure } from '@/features/learning/use-learning-failure'
import type { Slide } from '@/server/lessons/lesson-content'
import { fail, type Result } from '@/server/result'

async function saveCompletion(activityId: string): Promise<Result<{ saved: boolean }>> {
  try {
    return await completeActivityAction(activityId)
  } catch {
    return fail('unavailable')
  }
}

// Reaching the last slide completes the activity, once. Progress counts only after the server confirms it (E11-REQ-4).
export function LessonSlidesActivity({
  lesson,
  slides,
  activityId,
  nextHref,
  skipHref,
  left,
  imageUrls,
}: {
  lesson: SlidesLesson
  slides: Slide[]
  activityId: string
  nextHref: string
  skipHref?: string
  left?: Left
  imageUrls?: Record<string, string>
}) {
  const leave = useLearningFailure()
  const may = useMay()
  const [index, setIndex] = useState(0)
  const [saveFailed, setSaveFailed] = useState(false)
  // Going back from the last slide does not offer Skip again.
  const [reachedEnd, setReachedEnd] = useState(false)
  const requested = useRef(false)

  const finish = useCallback(async () => {
    setSaveFailed(false)
    const saved = await saveCompletion(activityId)
    if (saved.success || leave(saved.error)) return
    setSaveFailed(true)
    requested.current = false
  }, [activityId, leave])

  // The guard keeps a second visit to the last slide, and a strict-mode double run, from saving twice.
  useEffect(() => {
    if (index !== slides.length - 1 || requested.current) return
    requested.current = true
    void finish()
  }, [index, slides.length, finish])

  return (
    <LessonSlidesView
      lesson={lesson}
      slides={slides}
      index={index}
      onIndex={(to) => {
        setIndex(to)
        if (to === slides.length - 1) setReachedEnd(true)
      }}
      nextHref={nextHref}
      skipHref={reachedEnd ? undefined : skipHref}
      left={left}
      saveFailed={saveFailed}
      imageUrls={imageUrls}
      onRetrySave={() => {
        requested.current = true
        void finish()
      }}
      companion={
        may && <LessonMay step="slides" activityId={activityId} slide={{ n: index + 1, total: slides.length }} />
      }
    />
  )
}
