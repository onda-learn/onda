import { describe, expect, it } from 'vitest'
import { scheduleReview, type ReviewRating } from '@/server/review/schedule-review'

const ITEM = '7d1c0c8e-3d0e-4f43-8d0b-0f0b6f1b1a11'
const start = new Date('2026-01-01T20:00:00Z')

// Rates an item in order, each time on the day it came due.
async function replay(ratings: ReviewRating[], timeZone = 'UTC') {
  let state: unknown = {}
  let now = start
  const dues: Date[] = []
  for (const rating of ratings) {
    const next = await scheduleReview({ itemId: ITEM, state, rating, now, timeZone })
    state = next.schedule
    dues.push(next.dueAt)
    now = next.dueAt
  }
  return dues
}

describe('scheduleReview (ADR-0026)', () => {
  it('returns an item rated again earlier than one rated easy', async () => {
    const [again] = await replay(['again'])
    const [easy] = await replay(['easy'])
    expect(again!.getTime()).toBeLessThan(easy!.getTime())
  })

  it('returns every item on a later day than the rating, at the start of that day', async () => {
    for (const rating of ['again', 'hard', 'good', 'easy'] as const) {
      const [due] = await replay([rating], 'Asia/Ho_Chi_Minh')
      expect(due!.getTime()).toBeGreaterThanOrEqual(new Date('2026-01-02T17:00:00Z').getTime())
      expect(due!.getUTCHours()).toBe(17)
      expect(due!.getUTCMinutes()).toBe(0)
    }
  })

  it('grows the interval across three good ratings', async () => {
    const dues = await replay(['good', 'good', 'good'])
    const gaps = dues.map((d, i) => d.getTime() - (i === 0 ? start.getTime() : dues[i - 1]!.getTime()))
    expect(gaps[1]!).toBeGreaterThan(gaps[0]!)
    expect(gaps[2]!).toBeGreaterThan(gaps[1]!)
  })

  it('gives the same state for the same history, so state can be rebuilt', async () => {
    const a = await scheduleReview({ itemId: ITEM, state: {}, rating: 'good', now: start, timeZone: 'UTC' })
    const b = await scheduleReview({ itemId: ITEM, state: {}, rating: 'good', now: start, timeZone: 'UTC' })
    expect(b).toEqual(a)
    const again = await scheduleReview({
      itemId: ITEM,
      state: JSON.parse(JSON.stringify(a.schedule)),
      rating: 'hard',
      now: a.dueAt,
      timeZone: 'UTC',
    })
    expect(again.dueAt.getTime()).toBeGreaterThan(a.dueAt.getTime())
  })
})
