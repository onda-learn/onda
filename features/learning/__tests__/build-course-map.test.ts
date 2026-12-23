import { describe, expect, it } from 'vitest'
import { buildCourseMap, stageTarget, travelOrigin } from '@/features/learning/services/build-course-map'

const lessons = ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id.toUpperCase(), status: 'published' }))
const lectures = [
  { id: 'l1', title: 'One', position: 1 },
  { id: 'l2', title: 'Two', position: 2 },
]
const placements = [
  { lecture_id: 'l1', lesson_id: 'a', position: 1 },
  { lecture_id: 'l1', lesson_id: 'b', position: 2 },
  { lecture_id: 'l2', lesson_id: 'c', position: 1 },
  { lecture_id: 'l2', lesson_id: 'd', position: 2 },
]
const activityCounts = { a: 2, b: 1, c: 1, d: 3 }
const build = (completedCounts: Record<string, number>, over: Partial<Parameters<typeof buildCourseMap>[0]> = {}) =>
  buildCourseMap({ lectures, placements, lessons, activityCounts, completedCounts, ...over })
const states = (m: ReturnType<typeof build>) => m.lectures.flatMap((l) => l.stops.map((s) => s.state))

describe('buildCourseMap (E05-REQ-02)', () => {
  it('puts the marker on the first stop when nothing is done', () => {
    const m = build({})
    expect(states(m)).toEqual(['current', 'upcoming', 'upcoming', 'upcoming'])
    expect(m.current).toMatchObject({ lessonId: 'a', number: 1 })
    expect(m).toMatchObject({ total: 4, done: 0, complete: false })
    expect(m.lectures.map((l) => l.state)).toEqual(['current', 'upcoming'])
  })

  it('counts a stop done only when every activity of its lesson is complete (02.1)', () => {
    expect(states(build({ a: 1 }))[0]).toBe('current')
    expect(states(build({ a: 2 }))[0]).toBe('done')
  })

  it('moves the marker to the next stop inside one lecture (02.2)', () => {
    const m = build({ a: 2 })
    expect(states(m)).toEqual(['done', 'current', 'upcoming', 'upcoming'])
    expect(m.current).toMatchObject({ lessonId: 'b', number: 2 })
    expect(m.lectures.map((l) => l.state)).toEqual(['current', 'upcoming'])
  })

  it('marks a lecture completed when all its stops are done, then current moves on (02.3)', () => {
    const m = build({ a: 2, b: 1 })
    expect(m.lectures.map((l) => l.state)).toEqual(['completed', 'current'])
    expect(m.current).toMatchObject({ lessonId: 'c', number: 3 })
  })

  it('keeps a done stop after the current stop, and the current stop first in order (02.2)', () => {
    const m = build({ a: 2, d: 3 })
    expect(states(m)).toEqual(['done', 'current', 'upcoming', 'done'])
    expect(m.done).toBe(2)
  })

  it('completes a lecture ahead of the marker (02.3)', () => {
    const m = build({ c: 1, d: 3 })
    expect(m.lectures.map((l) => l.state)).toEqual(['current', 'completed'])
  })

  it('completes the course when every stop is done, with no current stop (02.4)', () => {
    const m = build({ a: 2, b: 1, c: 1, d: 3 })
    expect(m).toMatchObject({ complete: true, current: null, done: 4 })
    expect(m.lectures.map((l) => l.state)).toEqual(['completed', 'completed'])
  })

  it('counts a lesson with no activities as not done', () => {
    expect(states(build({}, { activityCounts: { ...activityCounts, a: 0 } }))[0]).toBe('current')
  })

  it('ignores completed activities beyond the lesson’s own count', () => {
    expect(states(build({ a: 2, b: 1, c: 5 }))[2]).toBe('done')
  })
})

describe('buildCourseMap order and hidden parts (E05-REQ-01.1, 01.2)', () => {
  it('orders lectures and stops by position and numbers the stops across lectures', () => {
    const m = build({}, { lectures: [...lectures].reverse(), placements: [...placements].reverse() })
    expect(m.lectures.map((l) => l.title)).toEqual(['One', 'Two'])
    expect(m.lectures.flatMap((l) => l.stops.map((s) => [s.lessonId, s.number]))).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
      ['d', 4],
    ])
  })

  it('hides a draft lesson and a lecture with no published lesson', () => {
    const m = build({}, { lessons: lessons.map((l) => (['c', 'd'].includes(l.id) ? { ...l, status: 'draft' } : l)) })
    expect(m.lectures.map((l) => l.title)).toEqual(['One'])
    expect(m.total).toBe(2)
  })

  it('skips a draft lesson when finding the current stop', () => {
    const m = build({}, { lessons: lessons.map((l) => (l.id === 'a' ? { ...l, status: 'draft' } : l)) })
    expect(m.current).toMatchObject({ lessonId: 'b', number: 1 })
  })

  it('links each stop to its lesson', () => {
    expect(build({}).lectures[0]!.stops[0]!.href).toBe('/lessons/a')
  })

  it('returns an empty map for a course with no published lesson', () => {
    expect(build({}, { placements: [] })).toMatchObject({
      lectures: [],
      total: 0,
      done: 0,
      current: null,
      complete: false,
    })
  })
})

describe('stageTarget (E05-REQ-06.4)', () => {
  it('continues at the current stop when the stage holds it', () => {
    const m = build({ a: 2 })
    expect(stageTarget(m.lectures[0]!, m.current)).toMatchObject({ continues: true, stop: { lessonId: 'b' } })
  })

  it('opens the first stop of a stage that does not hold the current stop', () => {
    const m = build({ a: 2 })
    expect(stageTarget(m.lectures[1]!, m.current)).toMatchObject({ continues: false, stop: { lessonId: 'c' } })
    const done = build({ a: 2, b: 1, c: 1, d: 3 })
    expect(stageTarget(done.lectures[0]!, done.current)).toMatchObject({ continues: false, stop: { lessonId: 'a' } })
  })
})

describe('travelOrigin (E05-REQ-08.1)', () => {
  it('names a done stop before the current stop', () => {
    expect(travelOrigin(build({ a: 2 }), 'a')).toBe('a')
    expect(travelOrigin(build({ a: 2, b: 1 }), 'b')).toBe('b')
  })

  it('ignores a stop that is not done, is after the current stop, or is unknown', () => {
    expect(travelOrigin(build({ a: 2 }), 'b')).toBeNull()
    expect(travelOrigin(build({ a: 2, d: 3 }), 'd')).toBeNull()
    expect(travelOrigin(build({ a: 2 }), 'nope')).toBeNull()
    expect(travelOrigin(build({ a: 2 }), undefined)).toBeNull()
  })

  it('ignores any stop when the course is complete', () => {
    expect(travelOrigin(build({ a: 2, b: 1, c: 1, d: 3 }), 'd')).toBeNull()
  })
})
