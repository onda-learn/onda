export type ResumeTarget = { kind: 'activity'; position: number } | { kind: 'summary' }

// Opens the activity after the furthest completed one, or the first. The summary needs every activity complete.
export function resumeTarget(activityIds: readonly string[], completed: Iterable<string>): ResumeTarget {
  const done = new Set(completed)
  const furthest = activityIds.findLastIndex((id) => done.has(id))
  if (furthest + 1 < activityIds.length) return { kind: 'activity', position: furthest + 2 }
  const firstOpen = activityIds.findIndex((id) => !done.has(id))
  return firstOpen === -1 ? { kind: 'summary' } : { kind: 'activity', position: firstOpen + 1 }
}
