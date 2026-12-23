import type { MapLecture, Stop } from '@/features/learning/services/build-course-map'

// The map's geometry, in one place: the picture and the marker's travel both read it. The course climbs, so rows stack from the bottom.
// The path winds across these horizontal positions (percent of the width), in course order.
export const WINDING = [30, 68, 76, 36, 24, 62]
export const LANDMARK_AT = [26, 72]
export const LECTURE_ROW = 150
export const STOP_ROW = 96

export type Point = { kind: 'lecture'; lecture: MapLecture; index: number } | { kind: 'stop'; stop: Stop }

export const toPoints = (lectures: MapLecture[]): Point[] =>
  lectures.flatMap((lecture, index): Point[] => [
    { kind: 'lecture', lecture, index },
    ...lecture.stops.map((stop): Point => ({ kind: 'stop', stop })),
  ])

export const rowHeight = (p: Point) => (p.kind === 'lecture' ? LECTURE_ROW : STOP_ROW)
export const xOf = (p: Point, n: number) =>
  p.kind === 'lecture' ? LANDMARK_AT[p.index % LANDMARK_AT.length]! : WINDING[n % WINDING.length]!
// Height of the path segment from one point up to the next.
export const segmentHeight = (a: Point, b: Point) => (rowHeight(a) + rowHeight(b)) / 2

// Pixels from the bottom of the map to the middle of point n's row.
export const centerOf = (points: Point[], n: number) =>
  points.slice(0, n).reduce((sum, p) => sum + rowHeight(p), 0) + rowHeight(points[n]!) / 2

// The place `u` points along the path (1.5 is half way up the segment after point 1): `left` in percent of the width, `bottom` in pixels.
// It follows the curve each Segment draws: a cubic that leaves and arrives straight up, with its controls half way up.
export function pointAlong(points: Point[], u: number): { left: number; bottom: number } {
  const k = Math.min(Math.floor(u), points.length - 2)
  const t = u - k
  const s = 1 - t
  const a = xOf(points[k]!, k)
  const b = xOf(points[k + 1]!, k + 1)
  const up = 1 - (s ** 3 + 1.5 * s * s * t + 1.5 * s * t * t)
  return {
    left: a * (s ** 3 + 3 * s * s * t) + b * (3 * s * t * t + t ** 3),
    bottom: centerOf(points, k) + segmentHeight(points[k]!, points[k + 1]!) * up,
  }
}
