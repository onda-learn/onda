import { describe, expect, it } from 'vitest'
import { dayBounds, localDate, localMidnight } from '@/server/review/local-day'

describe('local days', () => {
  it('finds the start of the next day in the organization zone', () => {
    // 20:00 UTC on Jan 1 is 03:00 on Jan 2 in Ho Chi Minh City (UTC+7).
    expect(localMidnight(new Date('2026-01-01T20:00:00Z'), 'Asia/Ho_Chi_Minh', 1).toISOString()).toBe(
      '2026-01-02T17:00:00.000Z',
    )
    expect(localMidnight(new Date('2026-01-01T20:00:00Z'), 'UTC', 1).toISOString()).toBe('2026-01-02T00:00:00.000Z')
  })

  it('bounds a day by its two midnights, across a clock change', () => {
    const { start, end } = dayBounds(new Date('2026-03-08T20:00:00Z'), 'America/New_York')
    expect(start.toISOString()).toBe('2026-03-08T05:00:00.000Z')
    expect(end.toISOString()).toBe('2026-03-09T04:00:00.000Z')
  })

  it('names the local day of an instant, and the day a number of days before it', () => {
    expect(localDate(new Date('2026-01-01T20:00:00Z'), 'Asia/Ho_Chi_Minh')).toBe('2026-01-02')
    expect(localDate(new Date('2026-01-01T20:00:00Z'), 'UTC')).toBe('2026-01-01')
    expect(localDate(localMidnight(new Date('2026-03-09T12:00:00Z'), 'America/New_York', -6), 'America/New_York')).toBe(
      '2026-03-03',
    )
  })
})
