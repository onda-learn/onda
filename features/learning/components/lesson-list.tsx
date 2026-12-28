import type { Theme } from '@/features/learning/theme'

// `completed` counts the member's completed activities; `done`: they completed every one (E05-REQ-02.1).
export type LessonListItem = {
  id: string
  title: string
  activityCount: number
  completed: number
  href: string
  done: boolean
}
export type Lecture = { id: string; title: string; lessons: LessonListItem[] }
// `done` and `total` count the course's stops; `href` opens its map. `cover` is an optional image URL; without one the theme artwork shows.
export type Course = {
  id: string
  title: string
  theme: Theme
  cover?: string
  featured?: boolean
  started?: boolean
  publishedAt?: string
  hasFinalQuiz?: boolean
  lectures: Lecture[]
  done: number
  total: number
  href: string
}
