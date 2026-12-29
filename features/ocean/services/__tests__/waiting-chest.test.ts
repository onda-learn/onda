import { describe, expect, it } from 'vitest'
import type { Discovery } from '@/features/ocean/services/treasures'
import { waitingChest } from '@/features/ocean/services/waiting-chest'

const row = (id: string, over: Partial<Discovery> = {}): Discovery => ({
  id,
  course_id: `course-${id}`,
  title: `Course ${id}`,
  item: null,
  created_at: '2026-01-01T00:00:00Z',
  opened_at: null,
  ...over,
})
const opened = row('o', { item: 'compass', opened_at: '2026-01-02T00:00:00Z' })

describe('waitingChest', () => {
  it('offers nothing when every chest is open', () => {
    expect(waitingChest([opened])).toBeUndefined()
  })

  it('leads to the one unopened chest', () => {
    expect(waitingChest([opened, row('a')])).toEqual({ href: '/ocean/treasures/a', title: 'Course a' })
  })

  it('keeps a chest of a course the learner can no longer read', () => {
    expect(waitingChest([row('a', { title: null })])).toEqual({ href: '/ocean/treasures/a', title: null })
  })

  it('leads to the collection with the number of several chests', () => {
    expect(waitingChest([row('a'), opened, row('b')])).toEqual({ href: '/ocean#treasures', count: 2 })
  })
})
