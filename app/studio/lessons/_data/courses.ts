import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'

const lesson = (
  id: string,
  title: string,
  activityCount: number,
  done = false,
  completed = done ? activityCount : 0,
): LessonListItem => ({
  id,
  title,
  activityCount,
  completed,
  href: '/studio/video',
  done,
})

export const courses: Course[] = [
  {
    id: 'conversations',
    title: 'Everyday conversations',
    theme: 'space',
    done: 1,
    total: 3,
    href: '/studio/course-map',
    lectures: [
      {
        id: 'asking',
        title: 'Asking questions',
        lessons: [
          lesson('open-questions', 'Ask without leading', 4, true),
          lesson('follow-up', 'Follow up with care', 2),
        ],
      },
      { id: 'listening', title: 'Listening', lessons: [lesson('pauses', 'Give a pause room', 2, false, 1)] },
    ],
  },
  {
    id: 'feedback',
    title: 'Giving feedback',
    theme: 'islands',
    done: 0,
    total: 1,
    href: '/studio/course-map?state=islands',
    lectures: [{ id: 'first-steps', title: 'First steps', lessons: [lesson('specific', 'Be specific', 3)] }],
  },
]

export const otherLessons: LessonListItem[] = [
  lesson('welcome', 'Welcome to Onda', 1),
  lesson('short-breaks', 'Take a short break', 2),
]

// Every lesson finished: nothing is left to keep learning.
const finished = (l: LessonListItem): LessonListItem => ({ ...l, done: true, completed: l.activityCount })
export const finishedCourses: Course[] = courses.map((c) => ({
  ...c,
  done: c.total,
  lectures: c.lectures.map((lec) => ({ ...lec, lessons: lec.lessons.map(finished) })),
}))
export const finishedOtherLessons: LessonListItem[] = otherLessons.map(finished)
