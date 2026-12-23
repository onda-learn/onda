type Input = {
  lectures: { id: string; title: string; position: number }[]
  placements: { lecture_id: string; lesson_id: string; position: number }[]
  lessons: { id: string; title: string; status: string }[]
  activityCounts: Record<string, number>
  // Distinct activities the member completed, per lesson.
  completedCounts: Record<string, number>
}

export type StopState = 'done' | 'current' | 'upcoming'
export type LectureState = 'completed' | 'current' | 'upcoming'
export type Stop = { lessonId: string; title: string; number: number; state: StopState; href: string }
export type MapLecture = { id: string; title: string; state: LectureState; stops: Stop[] }
export type CourseMap = { lectures: MapLecture[]; total: number; done: number; current: Stop | null; complete: boolean }

// The one progress rule: a lesson is done when every one of its activities is complete (E05-REQ-02.1).
export const isLessonDone = (activityCount: number, completedCount: number) =>
  activityCount > 0 && completedCount >= activityCount

// Distinct completed activities per lesson, from the member's `activity_progress` rows.
export function countCompleted(rows: { lesson_id: string; activity_id: string }[]): Record<string, number> {
  const seen = new Map<string, Set<string>>()
  for (const r of rows) seen.set(r.lesson_id, (seen.get(r.lesson_id) ?? new Set()).add(r.activity_id))
  return Object.fromEntries([...seen].map(([id, activities]) => [id, activities.size]))
}

// Pure, so the progress rules (E05-REQ-02) are testable. Only published lessons appear (E05-REQ-01.2).
// The current stop is the first one in course order that is not done; later done stops stay done.
export function buildCourseMap({ lectures, placements, lessons, activityCounts, completedCounts }: Input): CourseMap {
  const published = new Map(lessons.filter((l) => l.status === 'published').map((l) => [l.id, l]))
  const isDone = (id: string) => isLessonDone(activityCounts[id] ?? 0, completedCounts[id] ?? 0)

  let number = 0
  const ordered = [...lectures]
    .sort((a, b) => a.position - b.position)
    .flatMap((lec) => {
      const stops = placements
        .filter((p) => p.lecture_id === lec.id && published.has(p.lesson_id))
        .sort((a, b) => a.position - b.position)
        .map((p) => ({ lessonId: p.lesson_id, title: published.get(p.lesson_id)!.title, number: ++number }))
      return stops.length > 0 ? [{ id: lec.id, title: lec.title, stops }] : []
    })

  const currentId = ordered.flatMap((l) => l.stops).find((s) => !isDone(s.lessonId))?.lessonId
  const mapped = ordered.map((lec) => {
    const stops = lec.stops.map((s): Stop => ({
      ...s,
      state: s.lessonId === currentId ? 'current' : isDone(s.lessonId) ? 'done' : 'upcoming',
      href: `/lessons/${s.lessonId}`,
    }))
    const state: LectureState = stops.every((s) => s.state === 'done')
      ? 'completed'
      : stops.some((s) => s.state === 'current')
        ? 'current'
        : 'upcoming'
    return { id: lec.id, title: lec.title, state, stops }
  })

  const all = mapped.flatMap((l) => l.stops)
  return {
    lectures: mapped,
    total: all.length,
    done: all.filter((s) => s.state === 'done').length,
    current: all.find((s) => s.state === 'current') ?? null,
    complete: all.length > 0 && currentId === undefined,
  }
}

// A stage has one action: continue at the current stop when the stage holds it, otherwise open its first stop (E05-REQ-06.4).
export function stageTarget(lecture: MapLecture, current: Stop | null): { stop: Stop; continues: boolean } {
  const here = lecture.stops.find((s) => s.lessonId === current?.lessonId)
  return { stop: here ?? lecture.stops[0]!, continues: here !== undefined }
}

// The stop the marker travels from, or null. `from` comes from the URL, so it counts only when it is a done stop before the
// current one: any other value, a tampered one included, leaves the marker still (E05-REQ-08).
export function travelOrigin(map: CourseMap, from: string | undefined): string | null {
  const stops = map.lectures.flatMap((l) => l.stops)
  const here = stops.findIndex((s) => s.state === 'current')
  const at = stops.findIndex((s) => s.lessonId === from)
  return at >= 0 && at < here && stops[at]!.state === 'done' ? stops[at]!.lessonId : null
}
