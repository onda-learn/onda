import { buildCourseMap } from '@/features/learning/services/build-course-map'

// Five lectures, so every theme reuses landmarks it has fewer of (E05-REQ-04.2).
const titles = ['Asking', 'Listening', 'Following up', 'Feedback', 'Closing']

function course(lectureCount: number, perLecture: number) {
  const lectures = Array.from({ length: lectureCount }, (_, i) => ({
    id: `lecture-${i}`,
    title: titles[i % titles.length]!,
    position: i + 1,
  }))
  const lessons = lectures.flatMap((l, i) =>
    Array.from({ length: perLecture }, (_, k) => ({
      id: `lesson-${i}-${k}`,
      title: `${l.title} ${k + 1}`,
      status: 'published',
    })),
  )
  const placements = lessons.map((l, n) => ({
    lecture_id: `lecture-${Math.floor(n / perLecture)}`,
    lesson_id: l.id,
    position: (n % perLecture) + 1,
  }))
  const activityCounts = Object.fromEntries(lessons.map((l) => [l.id, 2]))
  return (done: number) => {
    const map = buildCourseMap({
      lectures,
      placements,
      lessons,
      activityCounts,
      completedCounts: Object.fromEntries(lessons.slice(0, done).map((l) => [l.id, 2])),
    })
    for (const lecture of map.lectures) for (const stop of lecture.stops) stop.href = '/studio/video'
    return map
  }
}

const short = course(5, 2)
export const midway = short(4)
// The stop the member finished last, where the marker starts its travel.
export const midwayFrom = 'lesson-1-1'
export const finished = short(10)
// Thirty-two lessons: the map scrolls and opens at the current stop.
export const longMidway = course(8, 4)(17)
