'use client'

import { useState } from 'react'
import { LessonSlidesView, type SlidesLesson } from '@/features/learning/components/lesson-slides-view'
import type { Slide } from '@/server/lessons/lesson-content'

// The slides screen with its own index, so the controls, the swipe and the keys work in the mock. Nothing is saved.
export function SlidesMock({
  lesson,
  slides,
  start,
  saveFailed,
  companion,
}: {
  lesson: SlidesLesson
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
      nextHref="/studio/quiz"
      saveFailed={saveFailed && index === slides.length - 1}
      companion={companion}
    />
  )
}
