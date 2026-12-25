import type { Course } from '@/features/learning/components/lesson-list'
import { many } from '../../explore/_data/courses'
import { courses } from '../../lessons/_data/courses'

// The learner's courses: the first has a cover, the second shows its theme artwork.
export const myCourses: Course[] = courses.map((c, i) => (i === 0 ? { ...c, cover: '/studio/cover-talk.svg' } : c))

export const featured: Course[] = many
  .filter((c) => c.done === 0 && !myCourses.some((m) => m.id === c.id))
  .map((c) => ({ ...c, lectures: [] }))
