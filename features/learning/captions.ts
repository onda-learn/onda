import type { Passage } from '@/server/lessons/parse-transcript'

// The rules here are defined in docs/features/lesson-media.md, section Captions.
export type CaptionTrack = { language: string; passages: Passage[] }
export type Captions = { lessonLanguage: string; tracks: CaptionTrack[] }

// The end of the last passage is not stored, so it is estimated from its length at a common reading speed.
const CHARACTERS_PER_SECOND = 15
const SHORTEST = 3
const LONGEST = 15

// The passage to show at a playback time, or null when there is none.
// It returns the passage object itself, so a component that keeps it in state re-renders only when the caption changes.
export function captionAt(passages: Passage[], seconds: number): Passage | null {
  let current: Passage | null = null
  let isLast = true
  for (const p of passages) {
    if (p.start > seconds) isLast = false
    else if (p.start <= seconds && (!current || p.start > current.start)) current = p
  }
  if (!current || !isLast) return current
  const shownFor = Math.min(LONGEST, Math.max(SHORTEST, current.text.length / CHARACTERS_PER_SECOND))
  return seconds < current.start + shownFor ? current : null
}

export const OFF = 'off'

// The track to show: the learner's choice, else the interface language, else the lesson's language, else none.
export function trackToShow(
  { tracks, lessonLanguage }: Captions,
  interfaceLanguage: string,
  choice: string | null,
): CaptionTrack | null {
  if (choice === OFF) return null
  const base = (tag: string) => tag.split('-')[0]
  const find = (tag: string) =>
    tracks.find((t) => t.language === tag) ?? tracks.find((t) => base(t.language) === base(tag))
  return (choice ? find(choice) : undefined) ?? find(interfaceLanguage) ?? find(lessonLanguage) ?? null
}

const KEY = 'onda.captions'

// Storage throws where the browser blocks it. The choice then lasts for the open video only.
export function captionChoice(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function rememberCaptionChoice(choice: string) {
  try {
    localStorage.setItem(KEY, choice)
  } catch {}
}
