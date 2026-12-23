import type { SearchLesson } from '@/features/learning/components/lesson-search-list'

const map = (id: string, title: string, href = '/studio/course-map') => ({ id, title, href })
const lesson = (
  id: string,
  title: string,
  activityCount: number,
  done: boolean,
  completed: number,
  courses: SearchLesson['courses'],
): SearchLesson => ({
  id,
  title,
  activityCount,
  completed,
  done,
  href: '/studio/video',
  courses,
})

const talk = map('talk', 'Everyday conversations')
const feedback = map('feedback', 'Giving feedback', '/studio/course-map?state=islands')
const onda = map('onda', 'Welcome to Onda')

// Mixed: done, in progress, not started; in two courses, in one, in none.
export const flat: SearchLesson[] = [
  lesson('open-questions', 'Ask without leading', 4, true, 4, [talk]),
  lesson('follow-up', 'Follow up with care', 2, false, 0, [talk, feedback]),
  lesson('pauses', 'Give a pause room', 2, false, 1, [talk]),
  lesson('specific', 'Be specific', 3, false, 0, [feedback]),
  lesson('welcome', 'Welcome to Onda', 1, true, 1, [onda]),
  lesson('tour', 'Find your way around', 3, false, 2, [onda]),
  lesson('short-breaks', 'Take a short break', 2, false, 0, []),
  lesson('long', 'Turn a hard conversation into a shared plan everyone can follow', 5, false, 0, [
    talk,
    feedback,
    onda,
  ]),
]
