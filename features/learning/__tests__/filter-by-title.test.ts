import { describe, expect, it } from 'vitest'
import { courseState } from '@/features/learning/course-state'
import { filterByTitle } from '@/features/learning/filter-by-title'

// E13-REQ-31, E13-REQ-34
describe('filterByTitle', () => {
  const items = [{ title: 'Giving feedback' }, { title: 'Đặt câu hỏi mở' }, { title: 'Welcome' }]

  it('keeps everything for an empty or blank query', () => {
    expect(filterByTitle(items, '')).toEqual(items)
    expect(filterByTitle(items, '   ')).toEqual(items)
  })

  it('matches part of a title, ignoring case', () => {
    expect(filterByTitle(items, 'FEED')).toEqual([items[0]])
  })

  it('ignores accents on both sides', () => {
    expect(filterByTitle(items, 'dat cau')).toEqual([items[1]])
    expect(filterByTitle(items, 'đặt')).toEqual([items[1]])
  })

  it('returns nothing when no title matches', () => {
    expect(filterByTitle(items, 'zzz')).toEqual([])
  })
})

// E13-REQ-30
describe('courseState', () => {
  it('is not started with no stop done', () => expect(courseState(0, 12)).toBe('new'))
  it('is in progress between none and all', () => expect(courseState(3, 12)).toBe('started'))
  it('is finished when every stop is done', () => expect(courseState(12, 12)).toBe('done'))
  it('is not started for a course with no stop', () => expect(courseState(0, 0)).toBe('new'))
})
