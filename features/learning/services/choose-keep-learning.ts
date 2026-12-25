import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'

// The card shows the lesson's size and the member's progress in it (E06-REQ-08.5).
export type KeepLearningTarget = { id: string; title: string; href: string; activityCount: number; completed: number }

const target = ({ id, title, href, activityCount, completed }: LessonListItem): KeepLearningTarget => ({
  id,
  title,
  href,
  activityCount,
  completed,
})

// A lesson can be in several courses. The first one in list order stands for it.
export const courseHolding = (courses: Course[], lessonId: string | null) =>
  courses.find((c) => c.lectures.some((lec) => lec.lessons.some((l) => l.id === lessonId)))

// E06-REQ-06.3, in order: the lesson last worked on if unfinished; else the current stop of the course it
// belongs to (the first unfinished lesson there); else the first unfinished lesson in list order.
// A last lesson that is no longer listed counts as none. Null means nothing is left to learn.
export function chooseKeepLearning(
  { courses, otherLessons }: { courses: Course[]; otherLessons: LessonListItem[] },
  lastLessonId: string | null,
): KeepLearningTarget | null {
  const lessonsOf = (c: Course) => c.lectures.flatMap((l) => l.lessons)
  const inCourses = courses.flatMap(lessonsOf)
  const open = (lessons: LessonListItem[]) => lessons.find((l) => !l.done)

  const last = [...inCourses, ...otherLessons].find((l) => l.id === lastLessonId)
  if (last && !last.done) return target(last)

  const course = courseHolding(courses, lastLessonId)
  const stop = course && open(lessonsOf(course))
  if (stop) return target(stop)

  const first = open([...inCourses, ...otherLessons])
  return first ? target(first) : null
}
