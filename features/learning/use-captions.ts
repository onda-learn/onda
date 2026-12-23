import { useCallback, useRef, useState } from 'react'
import { useLocale } from 'next-intl'
import {
  captionAt,
  captionChoice,
  rememberCaptionChoice,
  trackToShow,
  type Captions,
} from '@/features/learning/captions'
import type { Passage } from '@/server/lessons/parse-transcript'

const NONE: Passage[] = []

// The caption that goes with the player's time. The player calls `onTime`. The learner changes the language through `choose`.
export function useCaptions(captions: Captions) {
  const interfaceLanguage = useLocale()
  const [choice, setChoice] = useState(captionChoice)
  const [caption, setCaption] = useState<Passage | null>(null)
  const seconds = useRef(-1)
  const track = trackToShow(captions, interfaceLanguage, choice)
  const passages = track?.passages ?? NONE

  const onTime = useCallback(
    (now: number) => {
      seconds.current = now
      setCaption(captionAt(passages, now))
    },
    [passages],
  )
  // A paused video sends no time, so the new language is looked up at the last known one.
  const choose = (next: string) => {
    rememberCaptionChoice(next)
    setChoice(next)
    setCaption(captionAt(trackToShow(captions, interfaceLanguage, next)?.passages ?? NONE, seconds.current))
  }
  // A player that starts again starts at zero, and reports no time until it plays.
  const reset = () => {
    seconds.current = -1
    setCaption(null)
  }
  return { language: track?.language ?? null, text: caption?.text, onTime, choose, reset }
}
