'use client'

import { imageUrls } from '../_data/slides'
import { useState } from 'react'
import { LessonSlidesView, type SlidesLesson } from '@/features/learning/components/lesson-slides-view'
import type { Left } from '@/features/learning/resume'
import type { Slide } from '@/server/lessons/lesson-content'

// The slides screen with its own index, so the controls, the swipe and the keys work in the mock. Nothing is saved.
export function SlidesMock({
  lesson,
  nextHref,
  skipHref,
  left,
  slides,
  start,
  saveFailed,
  companion,
}: {
  lesson: SlidesLesson
  nextHref: string
  skipHref?: string
  left?: Left
  slides: Slide[]
  start: number
  saveFailed: boolean
  companion?: React.ReactNode
}) {
  const [index, setIndex] = useState(start)
  return (
    <LessonSlidesView
      lesson={lesson}
      slides={slides}
      index={index}
      onIndex={setIndex}
      nextHref={nextHref}
      skipHref={skipHref}
      left={left}
      imageUrls={imageUrls}
      saveFailed={saveFailed && index === slides.length - 1}
      companion={companion}
    />
  )
}
