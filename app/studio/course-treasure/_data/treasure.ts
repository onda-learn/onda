import { finished } from '../../course-map/_data/maps'
import { islandsFor } from '@/features/ocean/services/islands'

const stops = finished.lectures.flatMap((lecture) => lecture.stops)
export const course = {
  title: 'Everyday conversations',
  count: stops.length,
  island: islandsFor(stops.map((stop) => stop.lessonId))[0]!,
}
