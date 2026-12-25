import type { FinishCourse, FinishNext } from '@/features/learning/components/lesson-finish'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { chooseKeepLearning } from '@/features/learning/services/choose-keep-learning'
import type { Rewards } from '@/features/ocean/services/derive-ocean'
import { longCourses, longLesson } from '../../home/_data/long-names'
import { courses, finishedCourses, finishedOtherLessons, otherLessons } from '../../lessons/_data/courses'
import type { StateOf } from '../../screens'
import { rewards } from './summary'

export type NextState = Extract<StateOf<'summary'>, 'next' | `next-${string}`>

type List = { courses: Course[]; otherLessons: LessonListItem[] }
type Example = {
  title: string
  // The course the learner just finished. The headline then names it.
  finishedCourse?: string
  next: FinishNext
  course: FinishCourse | null
  rewards: Rewards | null
}

const finish = (l: LessonListItem): LessonListItem => ({ ...l, done: true, completed: l.activityCount })

// The first course with these lessons finished too.
const withDone = (ids: string[]): List => {
  const [first, ...rest] = courses as [Course, ...Course[]]
  const lectures = first.lectures.map((lec) => ({
    ...lec,
    lessons: lec.lessons.map((l) => (ids.includes(l.id) ? finish(l) : l)),
  }))
  const done = lectures.flatMap((l) => l.lessons).filter((l) => l.done).length
  return { courses: [{ ...first, lectures, done }, ...rest], otherLessons }
}

// The screen after `lessonId`. The home page's own rule picks the next lesson, so the two never disagree.
function after(list: List, lessonId: string, mapState: string, earned: Rewards | null): Example {
  const holds = (c: Course, id: string) => c.lectures.some((lec) => lec.lessons.some((l) => l.id === id))
  const course = list.courses.find((c) => holds(c, lessonId))
  const all = [...list.courses.flatMap((c) => c.lectures.flatMap((l) => l.lessons)), ...list.otherLessons]
  const target = chooseKeepLearning(list, lessonId)
  return {
    title: all.find((l) => l.id === lessonId)!.title,
    next: target ? { kind: 'lesson', target, sameCourse: !!course && holds(course, target.id) } : { kind: 'none' },
    course: course
      ? { title: course.title, done: course.done, total: course.total, mapHref: `/studio/course-map?state=${mapState}` }
      : null,
    rewards: earned,
  }
}

const both = rewards['daily-and-lesson']
const next = after({ courses, otherLessons }, 'open-questions', 'travel', both)
const courseDone: Example = {
  ...after(withDone(['follow-up', 'pauses']), 'pauses', 'complete', both),
  finishedCourse: courses[0]!.title,
}
// The first lesson of a long course is done; the one that follows has a long name too.
const longList: List = {
  courses: longCourses.slice(0, 1).map((c) => ({
    ...c,
    lectures: [
      {
        id: 'long-done',
        title: 'Lắng nghe',
        lessons: [finish({ ...longLesson, id: 'long-done' }), { ...longLesson, completed: 0 }],
      },
    ],
  })),
  otherLessons: [],
}

export const examples: Record<NextState, Example> = {
  next,
  'next-started': after(withDone(['follow-up']), 'follow-up', 'travel', rewards['lesson-only']),
  'next-suggested': after(
    { courses, otherLessons: otherLessons.map((l) => (l.id === 'welcome' ? finish(l) : l)) },
    'welcome',
    'travel',
    both,
  ),
  'next-repeat': after({ courses, otherLessons }, 'open-questions', 'space', rewards.complete),
  'next-streak': { ...next, rewards: rewards['streak-bonus'] },
  'next-course-done': { ...courseDone, next: { kind: 'quiz', href: '/studio/course-quiz' } },
  'next-course-done-no-quiz': courseDone,
  'next-none': after({ courses: finishedCourses, otherLessons: finishedOtherLessons }, 'welcome', 'complete', both),
  // The read of the next lesson failed. The screen says nothing about what is left.
  'next-failed': { ...next, next: { kind: 'unknown' } },
  'next-long': after(longList, 'long-done', 'mountains', rewards['streak-bonus']),
  'next-no-may': next,
  // A preview stores and earns nothing.
  'next-preview': { ...next, next: { kind: 'unknown' }, course: null, rewards: null },
}
