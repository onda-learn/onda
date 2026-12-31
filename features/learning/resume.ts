export type ResumeTarget = { kind: 'activity'; position: number } | { kind: 'summary' }

// A step of a lesson. The lesson is complete without its optional steps.
export type Step = { id: string; isOptional: boolean }

// The position of the required step that keeps the lesson open: the first after the furthest completed step, or the first
// of all. The summary sends the learner back there. Null when every required step is complete.
export function leftOf(steps: readonly Step[], completed: Iterable<string>): number | null {
  const done = new Set(completed)
  const open = (s: Step) => !s.isOptional && !done.has(s.id)
  const furthest = steps.findLastIndex((s) => done.has(s.id))
  const later = steps.findIndex((s, i) => i > furthest && open(s))
  const at = later === -1 ? steps.findIndex(open) : later
  return at === -1 ? null : at + 1
}

// Where the learner goes on: the step after the furthest completed one, optional or not, or the first required one still
// open. The summary needs every required step complete.
export function resumeTarget(steps: readonly Step[], completed: Iterable<string>): ResumeTarget {
  const done = new Set(completed)
  const left = leftOf(steps, done)
  if (left === null) return { kind: 'summary' }
  const after = steps.findLastIndex((s) => done.has(s.id)) + 2
  return { kind: 'activity', position: Math.min(left, after) }
}

// Where the activity at `position` leads. One still open skips what is already complete, so a finished quiz does not
// open again after its video. A completed one is a repeat and leads to the next. The summary sends an unfinished lesson back.
export function nextTarget(steps: readonly Step[], completed: Iterable<string>, position: number): ResumeTarget {
  const done = new Set(completed)
  const repeat = done.has(steps[position - 1]!.id)
  const next = steps.findIndex((s, i) => i >= position && (repeat || !done.has(s.id)))
  return next === -1 ? { kind: 'summary' } : { kind: 'activity', position: next + 1 }
}

// The position still to finish when the activity at `position` leads to the summary, which would send the learner back
// there. `complete` says whether this activity will be complete. Null when the summary opens, or is not next.
export function leftAfter(
  steps: readonly Step[],
  completed: Iterable<string>,
  position: number,
  complete: boolean,
): number | null {
  if (nextTarget(steps, completed, position).kind !== 'summary') return null
  const done = new Set(completed)
  const { id } = steps[position - 1]!
  if (complete) done.add(id)
  else done.delete(id)
  return leftOf(steps, done)
}

// What is left, as the button to the summary names it. `here`: it is the activity in view. The link stays the summary's:
// it reads the progress again, so a save that landed since this page rendered counts.
export type Left = { kind: 'video' | 'quiz' | 'slides'; here: boolean }
export const finishKey = { video: 'finishVideo', quiz: 'finishQuiz', slides: 'finishSlides' } as const
