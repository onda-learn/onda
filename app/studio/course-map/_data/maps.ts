import { buildCourseMap } from '@/features/learning/services/build-course-map'

// Five lectures, so every theme reuses landmarks it has fewer of (E05-REQ-04.2).
const titles = ['Asking', 'Listening', 'Following up', 'Feedback', 'Closing']
const lectures = titles.map((title, i) => ({ id: `lecture-${i}`, title, position: i + 1 }))
const lessons = titles.flatMap((title, i) => [0, 1].map((k) => ({ id: `lesson-${i}-${k}`, title: `${title} ${k + 1}`, status: 'published' })))
const placements = lessons.map((l, n) => ({ lecture_id: `lecture-${Math.floor(n / 2)}`, lesson_id: l.id, position: (n % 2) + 1 }))
const activityCounts = Object.fromEntries(lessons.map((l) => [l.id, 2]))

const withDone = (n: number) =>
  buildCourseMap({ lectures, placements, lessons, activityCounts, completedCounts: Object.fromEntries(lessons.slice(0, n).map((l) => [l.id, 2])) })

export const midway = withDone(4)
export const finished = withDone(lessons.length)
export const description = 'Ten short lessons on questions, listening and feedback.'
