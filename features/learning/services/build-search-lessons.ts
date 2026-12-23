import { isLessonDone } from '@/features/learning/services/build-course-map'
import type { SearchLesson } from '@/features/learning/components/lesson-search-list'

type Input = {
  courses: { id: string; title: string }[]
  lectures: { id: string; course_id: string }[]
  placements: { lecture_id: string; lesson_id: string }[]
  lessons: { id: string; title: string; status: string }[]
  activityCounts: Record<string, number>
  completedCounts: Record<string, number>
}

// Pure join for the Lessons tab (E13-REQ-33). Courses, lectures and placements are what the member can read;
// a placement in a course not in `courses` names nothing. Published lessons only, A–Z by title.
export function buildSearchLessons({
  courses,
  lectures,
  placements,
  lessons,
  activityCounts,
  completedCounts,
}: Input): SearchLesson[] {
  const courseOfLecture = new Map(lectures.map((l) => [l.id, l.course_id]))
  return lessons
    .filter((l) => l.status === 'published')
    .map((l) => {
      const held = new Set(placements.filter((p) => p.lesson_id === l.id).map((p) => courseOfLecture.get(p.lecture_id)))
      const count = activityCounts[l.id] ?? 0
      const completed = completedCounts[l.id] ?? 0
      return {
        id: l.id,
        title: l.title,
        activityCount: count,
        completed,
        href: `/lessons/${l.id}`,
        done: isLessonDone(count, completed),
        courses: courses
          .filter((c) => held.has(c.id))
          .map((c) => ({ id: c.id, title: c.title, href: `/courses/${c.id}` })),
      }
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}
