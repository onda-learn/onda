import { describe, expect, it } from 'vitest'
import { buildSearchLessons } from '@/features/learning/services/build-search-lessons'

// E13-REQ-33
describe('buildSearchLessons', () => {
  const input = {
    courses: [
      { id: 'c1', title: 'Alpha' },
      { id: 'c2', title: 'Beta' },
    ],
    lectures: [
      { id: 'lec1', course_id: 'c1' },
      { id: 'lec2', course_id: 'c2' },
      { id: 'lec3', course_id: 'hidden' },
    ],
    placements: [
      { lecture_id: 'lec1', lesson_id: 'l1' },
      { lecture_id: 'lec2', lesson_id: 'l1' },
      { lecture_id: 'lec3', lesson_id: 'l3' },
    ],
    lessons: [
      { id: 'l2', title: 'Zed', status: 'published' },
      { id: 'l1', title: 'Émile', status: 'published' },
      { id: 'l3', title: 'Hidden placement', status: 'published' },
      { id: 'l4', title: 'Draft', status: 'draft' },
    ],
    activityCounts: { l1: 2, l2: 1 },
    completedCounts: { l1: 2 },
  }
  const list = buildSearchLessons(input)

  it('names both readable courses of a lesson, each linking its map', () => {
    expect(list.find((l) => l.id === 'l1')!.courses).toEqual([
      { id: 'c1', title: 'Alpha', href: '/courses/c1' },
      { id: 'c2', title: 'Beta', href: '/courses/c2' },
    ])
  })

  it('shows no course for a lesson in none, or only in a course the member cannot read', () => {
    expect(list.find((l) => l.id === 'l2')!.courses).toEqual([])
    expect(list.find((l) => l.id === 'l3')!.courses).toEqual([])
  })

  it('lists published lessons A–Z, with state', () => {
    expect(list.map((l) => l.id)).toEqual(['l1', 'l3', 'l2'])
    expect(list[0]).toMatchObject({ done: true, completed: 2, activityCount: 2, href: '/lessons/l1' })
    expect(list[2]).toMatchObject({ done: false, completed: 0 })
  })
})
