import { describe, expect, it } from 'vitest'
import { buildLessonList } from '@/features/learning/services/build-lesson-list'

const lessons = [
  { id: 'l1', title: 'One', status: 'published' },
  { id: 'l2', title: 'Two', status: 'published' },
  { id: 'l3', title: 'Loose', status: 'published' },
  { id: 'l4', title: 'Draft', status: 'draft' },
]

// E01-REQ-01.1, 01.2
describe('buildLessonList', () => {
  const input = {
    courses: [{ id: 'c1', title: 'Course' }],
    lectures: [
      { id: 'lec2', course_id: 'c1', title: 'Second', position: 2 },
      { id: 'lec1', course_id: 'c1', title: 'First', position: 1 },
    ],
    placements: [
      { lecture_id: 'lec1', lesson_id: 'l2', position: 2 },
      { lecture_id: 'lec1', lesson_id: 'l1', position: 1 },
      { lecture_id: 'lec2', lesson_id: 'l4', position: 1 },
    ],
    lessons,
    activityCounts: { l1: 4, l2: 2, l3: 1 },
    completedCounts: { l1: 4, l2: 1 },
  }

  it('orders lectures and lessons and hides a draft lesson inside a course', () => {
    const { courses } = buildLessonList(input)
    expect(courses).toHaveLength(1)
    expect(courses[0]!.lectures.map((l) => l.title)).toEqual(['First'])
    expect(courses[0]!.lectures[0]!.lessons.map((l) => l.title)).toEqual(['One', 'Two'])
    expect(courses[0]!.lectures[0]!.lessons[0]).toMatchObject({ id: 'l1', activityCount: 4, href: '/lessons/l1' })
  })

  // E06-REQ-06.3
  it('marks each lesson done or not from the member progress', () => {
    const lessons = buildLessonList(input).courses[0]!.lectures[0]!.lessons
    expect(lessons.map((l) => [l.id, l.done])).toEqual([
      ['l1', true],
      ['l2', false],
    ])
  })

  // E06-REQ-08.5
  it('carries the completed-activity count of each lesson', () => {
    const lessons = buildLessonList(input).courses[0]!.lectures[0]!.lessons
    expect(lessons.map((l) => [l.id, l.completed])).toEqual([
      ['l1', 4],
      ['l2', 1],
    ])
    expect(buildLessonList(input).otherLessons[0]).toMatchObject({ id: 'l3', completed: 0 })
  })

  // E06-REQ-09.1
  it('gives each course its theme, falling back to space', () => {
    const themed = buildLessonList({ ...input, courses: [{ id: 'c1', title: 'Course', theme: 'islands' }] })
    expect(themed.courses[0]!.theme).toBe('islands')
    expect(buildLessonList(input).courses[0]!.theme).toBe('space')
  })

  // E05-REQ-01.3
  it('counts the stops done in each course and links its map', () => {
    expect(buildLessonList(input).courses[0]).toMatchObject({ done: 1, total: 2, href: '/courses/c1' })
  })

  it('starts a course with any step done, optional ones too', () => {
    const started = (completedCounts: Record<string, number>) =>
      buildLessonList({ ...input, completedCounts }).courses[0]!.started
    expect(started({ l1: 0 })).toBe(true)
    expect(started({ l3: 1 })).toBe(false)
  })

  it('lists published lessons of no course after the courses, never a draft', () => {
    expect(buildLessonList(input).otherLessons.map((l) => l.title)).toEqual(['Loose'])
  })
})
