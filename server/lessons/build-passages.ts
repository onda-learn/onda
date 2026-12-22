import type { Passage } from './parse-transcript.ts'

export type LessonText = { title: string; goal: string; videos: { activityId: string; transcript: Passage[] | null }[] }
export type PassagePiece = { kind: 'summary' | 'transcript'; activityId: string | null; startSeconds: number | null; position: number; text: string }

// A piece is about this long: long enough to carry an idea, short enough to rank on one.
const TARGET = 600

// Cuts text longer than TARGET at the last space before the limit, or at the limit when there is none.
function cut(text: string): string[] {
  const parts: string[] = []
  let rest = text
  while (rest.length > TARGET) {
    const space = rest.lastIndexOf(' ', TARGET)
    const at = space > 0 ? space : TARGET
    parts.push(rest.slice(0, at))
    rest = rest.slice(at).trimStart()
  }
  return [...parts, rest]
}

// The text of a lesson that a member may search: the title, the goal and each Video's transcript. Quiz text, answer
// keys, explanations and notes are never an input.
export function buildPassages(lesson: LessonText): PassagePiece[] {
  const pieces: PassagePiece[] = [{ kind: 'summary', activityId: null, startSeconds: null, position: 0, text: `${lesson.title}\n${lesson.goal}` }]
  for (const video of lesson.videos) {
    let open: { start: number; text: string } | null = null
    const flush = () => {
      if (open) pieces.push({ kind: 'transcript', activityId: video.activityId, startSeconds: open.start, position: 0, text: open.text })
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
        open = open ? { start: open.start, text: `${open.text} ${passage.text}` } : { start: passage.start, text: passage.text }
      }
    }
    flush()
  }
  return pieces.map((p, i) => ({ ...p, position: i + 1 }))
}
