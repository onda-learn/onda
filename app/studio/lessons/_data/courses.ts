import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'

const lesson = (id: string, title: string, activityCount: number): LessonListItem => ({
  id,
  title,
  activityCount,
  href: '/studio/video',
})

export const courses: Course[] = [
  {
    id: 'conversations',
    title: 'Everyday conversations',
    done: 1,
    total: 3,
    href: '/studio/course-map',
    lectures: [
      {
        id: 'asking',
        title: 'Asking questions',
        lessons: [lesson('open-questions', 'Ask without leading', 4), lesson('follow-up', 'Follow up with care', 2)],
      },
      { id: 'listening', title: 'Listening', lessons: [lesson('pauses', 'Give a pause room', 2)] },
    ],
  },
  {
    id: 'feedback',
    title: 'Giving feedback',
    done: 0,
    total: 1,
    href: '/studio/course-map?state=islands',
    lectures: [{ id: 'first-steps', title: 'First steps', lessons: [lesson('specific', 'Be specific', 3)] }],
  },
]

export const otherLessons: LessonListItem[] = [lesson('welcome', 'Welcome to Onda', 1), lesson('short-breaks', 'Take a short break', 2)]
