import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'

export type KeepLearningTarget = { id: string; title: string; href: string }

const target = ({ id, title, href }: LessonListItem): KeepLearningTarget => ({ id, title, href })

// E06-REQ-06.3, in order: the lesson last worked on if unfinished; else the current stop of the course it
// belongs to (the first unfinished lesson there); else the first unfinished lesson in list order.
// A last lesson that is no longer listed counts as none. Null means nothing is left to learn.
export function chooseKeepLearning({ courses, otherLessons }: { courses: Course[]; otherLessons: LessonListItem[] }, lastLessonId: string | null): KeepLearningTarget | null {
  const inCourse = courses.map((c) => c.lectures.flatMap((l) => l.lessons))
  const open = (lessons: LessonListItem[]) => lessons.find((l) => !l.done)

  const last = [...inCourse.flat(), ...otherLessons].find((l) => l.id === lastLessonId)
  if (last && !last.done) return target(last)

  const course = inCourse.find((lessons) => lessons.some((l) => l.id === lastLessonId))
  const stop = course && open(course)
  if (stop) return target(stop)

  const first = open([...inCourse.flat(), ...otherLessons])
  return first ? target(first) : null
}
