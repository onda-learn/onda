import type { ExploreCourse } from '@/features/learning/components/explore-view'

const map = '/studio/course-map'
const c = (
  id: string,
  title: string,
  theme: ExploreCourse['theme'],
  done: number,
  total: number,
  cover?: string,
): ExploreCourse => ({
  id,
  title,
  theme,
  done,
  total,
  cover: cover && `/studio/${cover}.svg`,
  href: map,
})

// Mixed: with and without a cover, the three states, one long title.
export const many: ExploreCourse[] = [
  c('talk', 'Everyday conversations', 'space', 1, 3, 'cover-talk'),
  c('feedback', 'Giving feedback', 'islands', 0, 8, 'cover-feedback'),
  c('onda', 'Welcome to Onda', 'islands', 5, 5),
  c('safety', 'Psychological safety in small teams', 'mountains', 4, 9, 'cover-safety'),
  c('planning', 'Planning a quarter', 'space', 0, 12, 'cover-planning'),
  c('long', 'Leading hard conversations with empathy, clarity and care for the whole team', 'mountains', 2, 10),
  c('coach', 'Coaching basics', 'islands', 0, 6),
  c('listen', 'Active listening', 'space', 6, 6, 'cover-talk'),
  c('meetings', 'Better meetings', 'mountains', 7, 11),
]
export const few: ExploreCourse[] = many.filter((_, i) => i === 0 || i === 2)
