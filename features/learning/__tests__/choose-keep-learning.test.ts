import { describe, expect, it } from 'vitest'
import { chooseKeepLearning } from '@/features/learning/services/choose-keep-learning'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'

const lesson = (id: string, done = false, completed = done ? 2 : 0): LessonListItem => ({
  id,
  title: `Title ${id}`,
  activityCount: 2,
  completed,
  href: `/lessons/${id}`,
  done,
})
const course = (id: string, lessons: LessonListItem[]): Course => ({
  id,
  title: id,
  theme: 'space',
  lectures: [{ id: `${id}-lec`, title: 'Lecture', lessons }],
  done: lessons.filter((l) => l.done).length,
  total: lessons.length,
  href: `/courses/${id}`,
})

// E06-REQ-06.3
describe('chooseKeepLearning', () => {
  const list = {
    courses: [course('c1', [lesson('a', true), lesson('b'), lesson('c')]), course('c2', [lesson('d'), lesson('e')])],
    otherLessons: [lesson('x'), lesson('y', true)],
  }

  it('picks the lesson last worked on when it is unfinished', () => {
    expect(chooseKeepLearning(list, 'e')).toEqual({
      id: 'e',
      title: 'Title e',
      href: '/lessons/e',
      activityCount: 2,
      completed: 0,
    })
    expect(chooseKeepLearning(list, 'x')?.id).toBe('x')
  })

  it('picks the current stop of the course when the last lesson is finished', () => {
    // a is done; the current stop of c1 is b, not c.
    expect(chooseKeepLearning(list, 'a')?.id).toBe('b')
  })

  it('picks the first unfinished lesson in list order when the last lesson is finished and loose', () => {
    expect(chooseKeepLearning(list, 'y')?.id).toBe('b')
  })

  it('moves to the next unfinished lesson in list order when the last course is finished', () => {
    const done = {
      courses: [course('c1', [lesson('a', true)]), course('c2', [lesson('d'), lesson('e')])],
      otherLessons: [lesson('x')],
    }
    expect(chooseKeepLearning(done, 'a')?.id).toBe('d')
  })

  it('starts at the first unfinished lesson when nothing was started', () => {
    expect(chooseKeepLearning(list, null)?.id).toBe('b')
    expect(chooseKeepLearning({ courses: [], otherLessons: [lesson('x'), lesson('z')] }, null)?.id).toBe('x')
  })

  it('ignores a last lesson that is no longer listed', () => {
    expect(chooseKeepLearning(list, 'gone')?.id).toBe('b')
  })

  it('names no target when everything is done or nothing is published', () => {
    const all = { courses: [course('c1', [lesson('a', true)])], otherLessons: [lesson('y', true)] }
    expect(chooseKeepLearning(all, 'a')).toBeNull()
    expect(chooseKeepLearning(all, null)).toBeNull()
    expect(chooseKeepLearning({ courses: [], otherLessons: [] }, null)).toBeNull()
  })
})
