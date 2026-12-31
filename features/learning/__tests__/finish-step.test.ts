import { describe, expect, it } from 'vitest'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { chooseKeepLearning, nextOf } from '@/features/learning/services/choose-keep-learning'
import { finishStep } from '@/features/learning/services/finish-step'

const lesson = (id: string, done = false, completed = done ? 2 : 0): LessonListItem => ({
  id,
  title: `Title ${id}`,
  activityCount: 2,
  completed,
  href: `/lessons/${id}`,
  done,
})
const course = (id: string, lessons: LessonListItem[], hasFinalQuiz = true): Course => ({
  id,
  title: `Course ${id}`,
  theme: 'space',
  hasFinalQuiz,
  lectures: [{ id: `${id}-lec`, title: 'Lecture', lessons }],
  done: lessons.filter((l) => l.done).length,
  total: lessons.length,
  href: `/courses/${id}`,
})
const nothing = { daily: 0, lesson: 0, bonus: null }
// A first completion of the last id in `finished`.
const first = (...finished: string[]) => ({ rewards: { ...nothing, daily: 1, lesson: 3 }, finished })
const repeat = (...finished: string[]) => ({ rewards: nothing, finished })

type List = Parameters<typeof nextOf>[0]
type Rest = Parameters<typeof finishStep> extends [unknown, string, ...infer R] ? R : never
const finish = (list: List | null, id: string, ...rest: Rest) => finishStep(list && nextOf(list, id), id, ...rest)

describe('finishStep', () => {
  const open = {
    courses: [course('c1', [lesson('a', true), lesson('b'), lesson('c')]), course('c2', [lesson('d')])],
    otherLessons: [lesson('x'), lesson('y', true)],
  }

  it('leads to the next stop of the same course, as the home page does', () => {
    const step = finish(open, 'a', first('a'))
    expect(step.next).toEqual({ kind: 'lesson', target: chooseKeepLearning(open, 'a'), place: 'next' })
    expect(step.next).toMatchObject({ target: { id: 'b' } })
    expect(step.course).toEqual({ title: 'Course c1', done: 1, total: 3, mapHref: '/courses/c1?from=a' })
    expect(step.finishedCourse).toBeNull()
  })

  it('says that the lesson comes earlier in the course when the learner skipped ahead', () => {
    const skipped = { courses: [course('c1', [lesson('a'), lesson('b', true), lesson('c')])], otherLessons: [] }
    const step = finish(skipped, 'b', first('b'))
    expect(step.next).toEqual({ kind: 'lesson', target: chooseKeepLearning(skipped, 'b'), place: 'earlier' })
    expect(step.next).toMatchObject({ target: { id: 'a' } })
  })

  it('names the lesson in the map link on a rewarded completion only', () => {
    expect(finish(open, 'a', repeat('a')).course?.mapHref).toBe('/courses/c1')
    expect(finish(open, 'a', null).course?.mapHref).toBe('/courses/c1')
  })

  it('suggests a lesson and shows no course after a lesson outside every course', () => {
    const step = finish(open, 'y', first('y'))
    expect(step.next).toMatchObject({ kind: 'lesson', target: { id: 'b' }, place: 'elsewhere' })
    expect(step.course).toBeNull()
  })

  it('does the same after a shared lesson that no list holds', () => {
    const step = finish(open, 'shared', first('shared'))
    expect(step.next).toMatchObject({ kind: 'lesson', target: { id: 'b' }, place: 'elsewhere' })
    expect(step.course).toBeNull()
  })

  describe('when every stop of the course is done', () => {
    const done = (hasFinalQuiz: boolean) => ({
      courses: [course('c1', [lesson('a', true), lesson('b', true)], hasFinalQuiz), course('c2', [lesson('d')])],
      otherLessons: [],
    })

    it('leads with the quiz when this completion finished the course', () => {
      const step = finish(done(true), 'b', first('a', 'b'))
      expect(step.finishedCourse).toBe('Course c1')
      expect(step.next).toEqual({ kind: 'quiz', href: '/courses/c1/quiz' })
      expect(step.course).toMatchObject({ done: 2, total: 2 })
    })

    it('counts the finish in any order of the stops, and ignores later lessons outside the course', () => {
      expect(finish(done(true), 'a', first('b', 'a', 'elsewhere')).finishedCourse).toBe('Course c1')
    })

    it('suggests the next lesson when the course has no quiz', () => {
      const step = finish(done(false), 'b', first('a', 'b'))
      expect(step.finishedCourse).toBe('Course c1')
      expect(step.next).toMatchObject({ kind: 'lesson', target: { id: 'd' }, place: 'elsewhere' })
    })

    const chest = (courseId: string) => ({
      id: `t-${courseId}`,
      courseId,
      href: `/ocean/treasures/t-${courseId}`,
      title: `Course ${courseId}`,
    })

    it('keeps the quiz in the lead while the chest waits', () => {
      const step = finish(done(true), 'b', first('a', 'b'), [chest('c1')])
      expect(step.next).toEqual({ kind: 'quiz', href: '/courses/c1/quiz' })
    })

    it('leads to the chest of the finished course when it has no quiz', () => {
      const step = finish(done(false), 'b', first('a', 'b'), [chest('c2'), chest('c1')])
      expect(step.next).toEqual({ kind: 'chest', href: '/ocean/treasures/t-c1' })
    })

    it('does not lead to the chest of another course', () => {
      const step = finish(done(false), 'b', first('a', 'b'), [chest('c2')])
      expect(step.next).toMatchObject({ kind: 'lesson', target: { id: 'd' } })
    })

    it.each([
      ['a repeat', repeat('a', 'b'), 'b'],
      ['an older lesson that is opened again', first('a', 'b'), 'a'],
    ])('does not lead to the chest after %s', (_, completion, id) => {
      expect(finish(done(false), id, completion, [chest('c1')]).next).toMatchObject({ kind: 'lesson' })
    })

    it.each([
      ['a repeat', 'b', repeat('a', 'b')],
      // Its first rewards stay listed until a repeat, so the reward alone would announce the course again.
      ['an older lesson that is opened again', 'a', first('a', 'b')],
      ['a failed read of the rewards', 'b', null],
    ])('claims no finished course after %s', (_, id, completion) => {
      const step = finish(done(true), id, completion)
      expect(step.finishedCourse).toBeNull()
      expect(step.next).toMatchObject({ kind: 'lesson', target: { id: 'd' } })
    })
  })

  it('uses the first course in list order for the tile, the map and the next lesson', () => {
    // `a` also closes `c1`, which comes later in the list. The list order differs from the id order on purpose.
    const both = {
      courses: [course('c9', [lesson('a', true), lesson('z')]), course('c1', [lesson('a', true)])],
      otherLessons: [],
    }
    const step = finish(both, 'a', first('a'))
    expect(step.course).toMatchObject({ title: 'Course c9', mapHref: '/courses/c9?from=a' })
    expect(step.next).toMatchObject({ target: { id: 'z' }, place: 'next' })
    expect(step.finishedCourse).toBeNull()
  })

  it('says that nothing is left only when lessons are listed and all are done', () => {
    const all = { courses: [], otherLessons: [lesson('y', true)] }
    expect(finish(all, 'y', first('y')).next).toEqual({ kind: 'none' })
    expect(finish({ courses: [], otherLessons: [] }, 'shared', first('shared')).next).toEqual({ kind: 'unknown' })
  })

  it('claims nothing without a list: a failed read or a preview', () => {
    expect(finish(null, 'a', first('a'))).toEqual({
      next: { kind: 'unknown' },
      course: null,
      finishedCourse: null,
    })
  })
})
