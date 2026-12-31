import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { isLessonDone } from '@/features/learning/services/build-course-map'
import { toTheme } from '@/features/learning/theme'

type Input = {
  courses: {
    id: string
    title: string
    theme?: string
    is_featured?: boolean
    published_at?: string | null
    has_final_quiz?: boolean
  }[]
  lectures: { id: string; course_id: string; title: string; position: number }[]
  placements: { lecture_id: string; lesson_id: string; position: number }[]
  lessons: { id: string; title: string; status: string }[]
  activityCounts: Record<string, number>
  // 0 for a lesson with only optional steps done, absent for one not started.
  completedCounts: Record<string, number>
}

// Pure grouping, so the order rules (E01-REQ-01.1, 01.2) are testable. Only published lessons appear.
// A lesson placed only in a course the member cannot see counts as loose.
export function buildLessonList({ courses, lectures, placements, lessons, activityCounts, completedCounts }: Input): {
  courses: Course[]
  otherLessons: LessonListItem[]
} {
  const published = new Map(
    lessons
      .filter((l) => l.status === 'published')
      .map((l): [string, LessonListItem] => [
        l.id,
        {
          id: l.id,
          title: l.title,
          activityCount: activityCounts[l.id] ?? 0,
          completed: completedCounts[l.id] ?? 0,
          href: `/lessons/${l.id}`,
          done: isLessonDone(activityCounts[l.id] ?? 0, completedCounts[l.id] ?? 0),
        },
      ]),
  )
  const placed = new Set<string>()

  const built = courses.flatMap((c) => {
    const lecs = lectures
      .filter((l) => l.course_id === c.id)
      .sort((a, b) => a.position - b.position)
      .flatMap((l) => {
        const items = placements
          .filter((p) => p.lecture_id === l.id && published.has(p.lesson_id))
          .sort((a, b) => a.position - b.position)
          .map((p) => published.get(p.lesson_id)!)
        items.forEach((i) => placed.add(i.id))
        return items.length > 0 ? [{ id: l.id, title: l.title, lessons: items }] : []
      })
    const stops = lecs.flatMap((l) => l.lessons)
    const done = stops.filter((l) => isLessonDone(activityCounts[l.id] ?? 0, completedCounts[l.id] ?? 0)).length
    return lecs.length > 0
      ? [
          {
            id: c.id,
            title: c.title,
            theme: toTheme(c.theme),
            featured: c.is_featured,
            publishedAt: c.published_at ?? undefined,
            hasFinalQuiz: c.has_final_quiz,
            started: stops.some((lesson) => completedCounts[lesson.id] !== undefined),
            lectures: lecs,
            done,
            total: stops.length,
            href: `/courses/${c.id}`,
          },
        ]
      : []
  })

  const otherLessons = [...published.values()]
    .filter((l) => !placed.has(l.id))
    .sort((a, b) => a.title.localeCompare(b.title))
  return { courses: built, otherLessons }
}
