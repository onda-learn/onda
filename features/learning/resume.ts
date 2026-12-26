export type ResumeTarget = { kind: 'activity'; position: number } | { kind: 'summary' }

// Opens the activity after the furthest completed one, or the first. The summary needs every activity complete.
export function resumeTarget(activityIds: readonly string[], completed: Iterable<string>): ResumeTarget {
  const done = new Set(completed)
  const furthest = activityIds.findLastIndex((id) => done.has(id))
  if (furthest + 1 < activityIds.length) return { kind: 'activity', position: furthest + 2 }
  const firstOpen = activityIds.findIndex((id) => !done.has(id))
  return firstOpen === -1 ? { kind: 'summary' } : { kind: 'activity', position: firstOpen + 1 }
}

// Where the activity at `position` leads. One still open skips what is already complete, so a finished quiz does not
// open again after its video. A completed one is a repeat and leads to the next. The summary sends an unfinished lesson back.
export function nextTarget(
  activityIds: readonly string[],
  completed: Iterable<string>,
  position: number,
): ResumeTarget {
  const done = new Set(completed)
  const repeat = done.has(activityIds[position - 1]!)
  const next = activityIds.findIndex((id, i) => i >= position && (repeat || !done.has(id)))
  return next === -1 ? { kind: 'summary' } : { kind: 'activity', position: next + 1 }
}
