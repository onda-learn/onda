import type { Slide } from './lesson-content.ts'
import type { Passage } from './parse-transcript.ts'

export type LessonText = {
  title: string
  goal: string
  videos: { activityId: string; transcript: Passage[] | null }[]
  slides?: { activityId: string; slides: Slide[] }[]
  references?: { title: string; text: string }[]
}
export type PassagePiece = {
  kind: 'summary' | 'transcript' | 'slide' | 'reference'
  activityId: string | null
  startSeconds: number | null
  position: number
  text: string
}

// A piece is about this long: long enough to carry an idea, short enough to rank on one.
const TARGET = 600

// Cuts text longer than TARGET at the last space or line break before the limit, or at the limit when there is none.
function cut(text: string): string[] {
  const parts: string[] = []
  let rest = text
  while (rest.length > TARGET) {
    const space = Math.max(rest.lastIndexOf(' ', TARGET), rest.lastIndexOf('\n', TARGET))
    const at = space > 0 ? space : TARGET
    parts.push(rest.slice(0, at))
    rest = rest.slice(at).trimStart()
  }
  return [...parts, rest]
}

// What a learner reads on a slide, one value to a line. The image and its description are not text of the slide.
export function slideText(slide: Slide): string {
  const lines: (string | undefined)[] =
    slide.layout === 'title'
      ? [slide.title, slide.subtitle]
      : slide.layout === 'points'
        ? [slide.title, ...slide.points]
        : slide.layout === 'image'
          ? [slide.title, slide.caption]
          : slide.layout === 'quote'
            ? [slide.quote, slide.attribution]
            : slide.layout === 'comparison'
              ? [slide.title, slide.left.label, ...slide.left.points, slide.right.label, ...slide.right.points]
              : [slide.title, ...slide.steps]
  return lines.filter(Boolean).join('\n')
}

// The text of a lesson that a member may search: the title, the goal, each Video's transcript, each slide and each reference.
// Quiz text, answer keys, explanations and notes are never an input.
export function buildPassages(lesson: LessonText): PassagePiece[] {
  const pieces: PassagePiece[] = [
    { kind: 'summary', activityId: null, startSeconds: null, position: 0, text: `${lesson.title}\n${lesson.goal}` },
  ]
  for (const video of lesson.videos) {
    let open: { start: number; text: string } | null = null
    const flush = () => {
      if (open)
        pieces.push({
          kind: 'transcript',
          activityId: video.activityId,
          startSeconds: open.start,
          position: 0,
          text: open.text,
        })
      open = null
    }
    for (const passage of video.transcript ?? []) {
      // A passage that cannot fit one piece is cut into pieces of its own; each keeps the passage's start.
      if (passage.text.length > TARGET) {
        flush()
        for (const part of cut(passage.text)) {
          open = { start: passage.start, text: part }
          flush()
        }
      } else if (open && open.text.length + 1 + passage.text.length > TARGET) {
        flush()
        open = { start: passage.start, text: passage.text }
      } else {
        open = open
          ? { start: open.start, text: `${open.text} ${passage.text}` }
          : { start: passage.start, text: passage.text }
      }
    }
    flush()
  }
  for (const activity of lesson.slides ?? []) {
    for (const slide of activity.slides) {
      const text = slideText(slide)
      if (text) pieces.push({ kind: 'slide', activityId: activity.activityId, startSeconds: null, position: 0, text })
    }
  }
  // Each piece of a reference opens with the title, so it ranks and reads on its own.
  for (const { title, text } of lesson.references ?? []) {
    for (const part of cut(text.trim()).filter(Boolean))
      pieces.push({
        kind: 'reference',
        activityId: null,
        startSeconds: null,
        position: 0,
        text: `${title}\n${part}`,
      })
  }
  return pieces.map((p, i) => ({ ...p, position: i + 1 }))
}
