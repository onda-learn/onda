import type { FinishChest } from '@/features/learning/components/lesson-finish'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { nextOf } from '@/features/learning/services/choose-keep-learning'
import { finishStep } from '@/features/learning/services/finish-step'
import type { Rewards } from '@/features/ocean/services/derive-ocean'
import { drafted } from '../../draft/_data/draft'
import { longCourses, longLesson } from '../../home/_data/long-names'
import { courses, finishedCourses, finishedOtherLessons, otherLessons } from '../../lessons/_data/courses'
import type { StateOf } from '../../screens'

const reward = (daily: number, lesson: number, bonus: Rewards['bonus'] = null): Rewards => ({ daily, lesson, bonus })
const both = reward(1, 3)
const streak = reward(1, 3, { stars: 10, days: 7 })
// A repeat on a day that already had its star.
const nothing = reward(0, 0)

type List = { courses: Course[]; otherLessons: LessonListItem[] }
type Example = ReturnType<typeof finishStep> & { title: string; rewards: Rewards | null; chests?: FinishChest[] }

const finish = (l: LessonListItem): LessonListItem => ({ ...l, done: true, completed: l.activityCount })
const lessonsOf = (c: Course) => c.lectures.flatMap((l) => l.lessons)
const all: List = { courses, otherLessons }

// The first course with these lessons finished too.
const withDone = (ids: string[], hasFinalQuiz = false): List => {
  const [first, ...rest] = courses as [Course, ...Course[]]
  const lectures = first.lectures.map((lec) => ({
    ...lec,
    lessons: lec.lessons.map((l) => (ids.includes(l.id) ? finish(l) : l)),
  }))
  const done = lectures.flatMap((l) => l.lessons).filter((l) => l.done).length
  return { courses: [{ ...first, lectures, done, hasFinalQuiz }, ...rest], otherLessons }
}

// The screen after `lessonId`, decided by the production rule. Only the addresses become Studio ones.
function after(list: List, lessonId: string, mapState: string, rewards: Rewards): Example {
  const lessons = [...list.courses.flatMap(lessonsOf), ...list.otherLessons]
  const others = lessons.filter((l) => l.done && l.id !== lessonId).map((l) => l.id)
  // A finished course leaves its chest unopened.
  const chests = list.courses.map((c) => ({
    id: c.id,
    courseId: c.id,
    title: c.title,
    href: '/studio/course-treasure',
  }))
  const completion = { rewards, finished: [...others, lessonId] }
  const { next, course, finishedCourse } = finishStep(nextOf(list, lessonId), lessonId, completion, chests)
  return {
    title: lessons.find((l) => l.id === lessonId)!.title,
    next: next.kind === 'quiz' ? { ...next, href: '/studio/course-quiz' } : next,
    course: course && { ...course, mapHref: `/studio/course-map?state=${mapState}` },
    finishedCourse,
    rewards,
    chests: chests.filter((c) => c.title === finishedCourse),
  }
}

const next = after(all, 'open-questions', 'travel', both)
const unknown = finishStep(null, '', null)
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

export const examples: Record<StateOf<'summary'>, Example> = {
  next,
  started: after(withDone(['follow-up']), 'follow-up', 'travel', reward(0, 3)),
  // A lesson outside every course, as after one that was shared by link.
  suggested: after(
    { courses, otherLessons: otherLessons.map((l) => (l.id === 'welcome' ? finish(l) : l)) },
    'welcome',
    'travel',
    both,
  ),
  // The learner finished the last lesson before the one in the middle.
  skipped: after(withDone(['pauses']), 'pauses', 'travel', both),
  repeat: after(all, 'open-questions', 'space', nothing),
  streak: { ...next, rewards: streak },
  'course-done': after(withDone(['follow-up', 'pauses'], true), 'pauses', 'complete', both),
  'course-done-no-quiz': after(withDone(['follow-up', 'pauses']), 'pauses', 'complete', both),
  none: after({ courses: finishedCourses, otherLessons: finishedOtherLessons }, 'welcome', 'complete', both),
  // The read of the lessons failed. The screen says nothing about what is left.
  failed: { ...next, ...unknown },
  long: after(longList, 'long-done', 'mountains', streak),
  'no-may': next,
  // A preview stores and earns nothing.
  preview: { ...unknown, title: drafted.title, rewards: null },
  card: next,
  'role-play': next,
}
