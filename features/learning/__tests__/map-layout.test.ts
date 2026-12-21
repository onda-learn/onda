import { describe, expect, it } from 'vitest'
import { buildCourseMap } from '@/features/learning/services/build-course-map'
import { LECTURE_ROW, STOP_ROW, centerOf, pointAlong, rowHeight, toPoints, xOf } from '@/features/learning/map-layout'

const lessons = ['a', 'b'].map((id) => ({ id, title: id, status: 'published' }))
const map = buildCourseMap({
  lectures: [{ id: 'l1', title: 'One', position: 1 }],
  placements: lessons.map((l, i) => ({ lecture_id: 'l1', lesson_id: l.id, position: i + 1 })),
  lessons,
  activityCounts: { a: 1, b: 1 },
  completedCounts: {},
})
const points = toPoints(map.lectures)

describe('map layout (E05-REQ-08.1)', () => {
  it('lists the landmark first, then its stops, and stacks rows from the bottom', () => {
    expect(points.map((p) => p.kind)).toEqual(['lecture', 'stop', 'stop'])
    expect(centerOf(points, 0)).toBe(LECTURE_ROW / 2)
    expect(centerOf(points, 1)).toBe(LECTURE_ROW + STOP_ROW / 2)
    expect(centerOf(points, 2)).toBe(LECTURE_ROW + STOP_ROW + STOP_ROW / 2)
    expect(rowHeight(points[1]!)).toBe(STOP_ROW)
  })

  it('starts and ends a travel on its points, and climbs in between', () => {
    expect(pointAlong(points, 1)).toEqual({ left: xOf(points[1]!, 1), bottom: centerOf(points, 1) })
    expect(pointAlong(points, 2)).toEqual({ left: xOf(points[2]!, 2), bottom: centerOf(points, 2) })
    const mid = pointAlong(points, 1.5)
    expect(mid.bottom).toBeGreaterThan(centerOf(points, 1))
    expect(mid.bottom).toBeLessThan(centerOf(points, 2))
  })
})
