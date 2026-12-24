import type { Course } from '@/features/learning/components/lesson-list'
import { courseState } from '@/features/learning/course-state'

// The home row (E13-REQ-32): courses the member was added to and courses they have progress in, no finished course.
// Started courses come first, the one learned last on top; then courses not started, the newest addition first.
// `added` is the member's undeleted course_members rows; `learned` maps a lesson id to its latest progress time.
export function chooseMyCourses(
  courses: Course[],
  added: { course_id: string; created_at: string }[],
  learned: Map<string, string>,
): Course[] {
  const addedAt = new Map(added.map((a) => [a.course_id, Date.parse(a.created_at)]))
  const lastLearned = (c: Course) =>
    Math.max(0, ...c.lectures.flatMap((l) => l.lessons.map((x) => Date.parse(learned.get(x.id) ?? '') || 0)))
  const rows = courses
    .filter((c) => courseState(c.done, c.total) !== 'done')
    .map((c) => ({ c, learned: lastLearned(c), added: addedAt.get(c.id) }))
    .filter((r) => r.learned > 0 || r.added !== undefined)
  const byTitle = (a: Course, b: Course) => a.title.localeCompare(b.title)
  return [
    ...rows.filter((r) => r.learned > 0).sort((a, b) => b.learned - a.learned || byTitle(a.c, b.c)),
    ...rows.filter((r) => r.learned === 0).sort((a, b) => b.added! - a.added! || byTitle(a.c, b.c)),
  ].map((r) => r.c)
}

// One completed activity counts even before the first stop is done.
function discoveryGroup(course: Course) {
  const state = courseState(course.done, course.total)
  if (state === 'done') return 3
  if (course.started || state === 'started') return 2
  return course.featured ? 0 : 1
}

export function compareExplore(a: Course, b: Course) {
  return (
    discoveryGroup(a) - discoveryGroup(b) ||
    (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  )
}

export function chooseFeatured(courses: Course[], mine: Course[]) {
  const excluded = new Set(mine.map((course) => course.id))
  return courses
    .filter((course) => discoveryGroup(course) === 0 && !excluded.has(course.id))
    .sort(compareExplore)
    .slice(0, 8)
}
