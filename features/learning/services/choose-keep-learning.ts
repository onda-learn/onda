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

type List = { courses: Course[]; otherLessons: LessonListItem[] }
const lessonsOf = (c: Course) => c.lectures.flatMap((l) => l.lessons)
const open = (lessons: LessonListItem[]) => {
  const first = lessons.find((l) => !l.done)
  return first ? target(first) : null
}

// E06-REQ-06.3, rules 1 and 2: the lesson last worked on if unfinished; else the current stop of the course it belongs to
// (the first unfinished lesson there). A last lesson that is no longer listed counts as none.
export function chooseFromLast({ courses, otherLessons }: List, lastLessonId: string | null) {
  const last = [...courses.flatMap(lessonsOf), ...otherLessons].find((l) => l.id === lastLessonId)
  if (last && !last.done) return target(last)
  const course = courseHolding(courses, lastLessonId)
  return course ? open(lessonsOf(course)) : null
}

// Rule 3: the first unfinished lesson in list order. Null means nothing is left to learn.
export const chooseFirstOpen = ({ courses, otherLessons }: List) =>
  open([...courses.flatMap(lessonsOf), ...otherLessons])

// The lesson to offer. `hasLessons` is false when nothing is published for the learner.
export type NextLesson = { target: KeepLearningTarget | null; hasLessons: boolean }

// The answer of the three rules over a whole list, for the mocks and tests that hold one.
export const nextOf = (list: List, lastLessonId: string | null): NextLesson & { courses: Course[] } => ({
  target: chooseKeepLearning(list, lastLessonId),
  hasLessons: list.courses.length + list.otherLessons.length > 0,
  courses: list.courses,
})

// The three rules over a whole list.
export const chooseKeepLearning = (list: List, lastLessonId: string | null): KeepLearningTarget | null =>
  chooseFromLast(list, lastLessonId) ?? chooseFirstOpen(list)
