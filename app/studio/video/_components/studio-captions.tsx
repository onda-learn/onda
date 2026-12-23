'use client'

import { useState } from 'react'
import { OFF } from '@/features/learning/captions'
import { LessonCaptions } from '@/features/learning/components/lesson-captions'
import { captions } from '../_data/lesson'

// The real control over fixed text: the mock has no player, so the caption stands still.
export function StudioCaptions() {
  const [choice, setChoice] = useState('en')
  return (
    <LessonCaptions
      languages={Object.keys(captions)}
      language={choice === OFF ? null : choice}
      text={captions[choice]}
      onChoose={setChoice}
    />
  )
}
