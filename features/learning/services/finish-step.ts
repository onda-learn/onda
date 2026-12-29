import type { FinishChest, FinishCourse, FinishNext } from '@/features/learning/components/lesson-finish'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { chooseKeepLearning, courseHolding } from '@/features/learning/services/choose-keep-learning'
import type { Completion } from '@/features/ocean/services/derive-ocean'

const holds = (course: Course, id: string) => courseHolding([course], id) !== undefined

// Where the offered lesson stands, seen from the finished one.
function placeOf(course: Course | undefined, targetId: string, lessonId: string) {
  const ids = course?.lectures.flatMap((lec) => lec.lessons.map((l) => l.id)) ?? []
  if (!ids.includes(targetId)) return 'elsewhere'
  return ids.indexOf(targetId) < ids.indexOf(lessonId) ? 'earlier' : 'next'
}

// What the summary of a finished lesson offers next. The home page's rule picks the lesson, and the course shown is the one
// that rule walks, so the tile, its map and the next lesson agree when several courses hold the lesson.
// `list` is null for a preview or a failed read, `completion` is null when the rewards are unknown: neither claims anything.
export function finishStep(
  list: { courses: Course[]; otherLessons: LessonListItem[] } | null,
  lessonId: string,
  completion: Completion | null,
  // The learner's unopened chests of this lesson.
  chests: FinishChest[] = [],
): { next: FinishNext; course: FinishCourse | null; finishedCourse: string | null } {
  if (!list || list.courses.length + list.otherLessons.length === 0)
    return { next: { kind: 'unknown' }, course: null, finishedCourse: null }

  const course = courseHolding(list.courses, lessonId)
  const earned = !!completion && completion.rewards.lesson > 0
  // An older lesson keeps its rewards too, so the reward alone proves nothing.
  const closing = course && completion?.finished.findLast((id) => holds(course, id)) === lessonId
  const finished = course && earned && closing && course.done === course.total ? course : null

  const target = chooseKeepLearning(list, lessonId)
  const chest = finished && chests.find((c) => c.courseId === finished.id)
  const next: FinishNext = finished?.hasFinalQuiz
    ? { kind: 'quiz', href: `${finished.href}/quiz` }
    : chest
      ? { kind: 'chest', href: chest.href }
      : target
        ? { kind: 'lesson', target, place: placeOf(course, target.id, lessonId) }
        : { kind: 'none' }
  return {
    next,
    course: course
      ? {
          title: course.title,
          done: course.done,
          total: course.total,
          // The map moves its marker from the lesson that was just finished (E05-REQ-08.1).
          mapHref: earned ? `${course.href}?from=${lessonId}` : course.href,
        }
      : null,
    finishedCourse: finished?.title ?? null,
  }
}
