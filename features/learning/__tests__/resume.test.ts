import { describe, expect, it } from 'vitest'
import { nextTarget, resumeTarget } from '@/features/learning/resume'

const activities = ['a1', 'a2', 'a3', 'a4']

// E01-REQ-13.1, 15.1, 15.2
describe('resumeTarget', () => {
  it('opens the first activity when none is complete', () => {
    expect(resumeTarget(activities, [])).toEqual({ kind: 'activity', position: 1 })
  })

  it('opens the activity after the furthest completed one', () => {
    expect(resumeTarget(activities, ['a1', 'a2'])).toEqual({ kind: 'activity', position: 3 })
    expect(resumeTarget(activities, ['a2'])).toEqual({ kind: 'activity', position: 3 })
  })

  it('shows the summary when every activity is complete', () => {
    expect(resumeTarget(activities, activities)).toEqual({ kind: 'summary' })
  })

  it('never shows the summary while an activity is incomplete', () => {
    expect(resumeTarget(activities, ['a2', 'a3', 'a4'])).toEqual({ kind: 'activity', position: 1 })
  })
})

describe('where an activity leads', () => {
  const ids = ['a', 'b', 'c']
  it('leads to the next activity on a first run and on a repeat', () => {
    expect(nextTarget(ids, [], 1)).toEqual({ kind: 'activity', position: 2 })
    expect(nextTarget(ids, ids, 1)).toEqual({ kind: 'activity', position: 2 })
    expect(nextTarget(ids, ids, 3)).toEqual({ kind: 'summary' })
  })
  it('skips what is already complete when the activity itself is not', () => {
    expect(nextTarget(ids, ['b'], 1)).toEqual({ kind: 'activity', position: 3 })
    expect(nextTarget(ids, ['b', 'c'], 1)).toEqual({ kind: 'summary' })
    expect(nextTarget(ids, ['a'], 3)).toEqual({ kind: 'summary' })
  })
})
