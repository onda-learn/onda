import { describe, expect, it } from 'vitest'
import { deriveOcean, rewardsOfCompletion, type OceanInput } from '@/features/ocean/services/derive-ocean'

// Day n of January 2026 at a clock time, in UTC.
const at = (day: number, time = '10:00:00') => `2026-01-${String(day).padStart(2, '0')}T${time}Z`
const done = (lessonId: string, day: number, time?: string, activityId = `${lessonId}-1`) => ({
  lessonId,
  activityId,
  at: at(day, time),
})
const input = (over: Partial<OceanInput>): OceanInput => ({
  completions: [],
  attempts: [],
  activityCounts: {},
  timeZone: 'UTC',
  now: at(1, '23:00:00'),
  ...over,
})

// One one-activity lesson per learning day. Day numbers run past 31 into the next months through Date.
const lessonPerDay = (days: number[]) => ({
  completions: days.map((d) => ({
    lessonId: `L${d}`,
    activityId: `L${d}-1`,
    at: new Date(Date.UTC(2026, 0, d, 10)).toISOString(),
  })),
  activityCounts: Object.fromEntries(days.map((d) => [`L${d}`, 1])),
})
const dayAt = (d: number, hour: number) => new Date(Date.UTC(2026, 0, d, hour)).toISOString()

describe('deriveOcean stars and streak (E06-REQ-02.1 to 02.4)', () => {
  it('one new lesson a day for seven days: 41 stars, streak 7', () => {
    const o = deriveOcean(input({ ...lessonPerDay([1, 2, 3, 4, 5, 6, 7]), now: at(7, '20:00:00') }))
    expect(o.stars).toEqual({ daily: 7, lesson: 21, review: 0, bonus: 13, total: 41 })
    expect(o.streak).toBe(7)
    expect(o.lessons).toHaveLength(7)
  })

  it('a lesson done again on a later day earns the daily star only (02.2)', () => {
    const o = deriveOcean(
      input({
        completions: [done('A', 1, '10:00:00', 'a1'), done('A', 1, '10:05:00', 'a2')],
        attempts: [{ lessonId: 'A', at: at(2) }],
        activityCounts: { A: 2 },
        now: at(2, '20:00:00'),
      }),
    )
    expect(o.stars).toEqual({ daily: 2, lesson: 3, review: 0, bonus: 0, total: 5 })
    expect(o.lessons).toHaveLength(1)
  })

  it('three days, a missed day, three days: two 3-day bonuses, streak 3, the first streak keeps its stars (02.3, 02.4)', () => {
    const o = deriveOcean(input({ ...lessonPerDay([1, 2, 3, 5, 6, 7]), now: at(7, '20:00:00') }))
    expect(o.stars.bonus).toBe(6)
    expect(o.stars.total).toBe(6 + 18 + 6)
    expect(o.streak).toBe(3)
  })

  it('a streak counts while its last day is today or yesterday, and is 0 after a longer break (02.4)', () => {
    const base = lessonPerDay([1, 2, 3])
    expect(deriveOcean(input({ ...base, now: at(3, '23:59:00') })).streak).toBe(3)
    expect(deriveOcean(input({ ...base, now: at(4, '08:00:00') })).streak).toBe(3)
    const after = deriveOcean(input({ ...base, now: at(5, '08:00:00') }))
    expect(after.streak).toBe(0)
    expect(after.stars.total).toBe(3 + 9 + 3)
  })

  it('pays each streak bonus once per streak: 3, 7, 14, 30, 90, 365 days (02.3)', () => {
    const bonusAfter = (n: number) => {
      const days = Array.from({ length: n }, (_, i) => i + 1)
      return deriveOcean(input({ ...lessonPerDay(days), now: dayAt(n, 20) })).stars.bonus
    }
    expect([2, 3, 6, 7, 13, 14, 29, 30, 89, 90, 364, 365].map(bonusAfter)).toEqual([
      0, 3, 3, 13, 13, 43, 43, 143, 143, 443, 443, 1643,
    ])
  })

  it('counts a day with only an answer, and a day with only a completed activity (01.1)', () => {
    const o = deriveOcean(
      input({
        completions: [done('A', 1)],
        attempts: [{ lessonId: 'B', at: at(2) }],
        activityCounts: { A: 2, B: 1 },
        now: at(2, '20:00:00'),
      }),
    )
    expect(o.stars).toEqual({ daily: 2, lesson: 0, review: 0, bonus: 0, total: 2 })
    expect(o.streak).toBe(2)
  })

  it('earns no lesson reward and grows no coral until every activity is done (02.2, 03.1)', () => {
    const o = deriveOcean(input({ completions: [done('A', 1)], activityCounts: { A: 2 } }))
    expect(o.stars.lesson).toBe(0)
    expect(o.lessons).toEqual([])
  })

  it('lists corals in completion order and ignores moments after now', () => {
    const o = deriveOcean(
      input({
        completions: [done('B', 2), done('A', 3), done('C', 9)],
        activityCounts: { A: 1, B: 1, C: 1 },
        now: at(4),
      }),
    )
    expect(o.lessons.map((l) => l.lessonId)).toEqual(['B', 'A'])
  })
})

describe('learning day in the organization time zone (E06-REQ-01.1)', () => {
  // 23:30 and 00:30 local in Ho Chi Minh City (UTC+7) are 16:30 and 17:30 UTC on one UTC day.
  const events = {
    attempts: [
      { lessonId: 'A', at: '2026-01-01T16:30:00Z' },
      { lessonId: 'A', at: '2026-01-01T17:30:00Z' },
    ],
    now: '2026-01-02T05:00:00Z',
  }

  it('splits them into two learning days in a non-UTC zone', () => {
    const o = deriveOcean(input({ ...events, timeZone: 'Asia/Ho_Chi_Minh' }))
    expect(o.stars.daily).toBe(2)
    expect(o.streak).toBe(2)
  })

  it('keeps them on one day in UTC', () => {
    expect(deriveOcean(input({ ...events, timeZone: 'UTC' })).stars.daily).toBe(1)
  })

  it('two zones see different days for the same moments (ADR-0005)', () => {
    const same = {
      attempts: [{ lessonId: 'A', at: '2026-01-01T20:00:00Z' }],
      completions: [done('B', 2, '00:30:00')],
      now: '2026-01-02T01:00:00Z',
    }
    expect(deriveOcean(input({ ...same, timeZone: 'UTC' })).stars.daily).toBe(2)
    expect(deriveOcean(input({ ...same, timeZone: 'Asia/Ho_Chi_Minh' })).stars.daily).toBe(1)
  })
})

describe('rewardsOfCompletion: the rewards a lesson ending earned (E06-REQ-04.1)', () => {
  const none = { daily: 0, lesson: 0, bonus: null }

  it('a first lesson on a new day: daily star and lesson reward', () => {
    expect(rewardsOfCompletion(input({ ...lessonPerDay([1]) }), 'L1')).toEqual({ daily: 1, lesson: 3, bonus: null })
  })

  it('a second lesson the same day: lesson reward only', () => {
    const i = input({
      completions: [done('A', 1, '09:00:00'), done('B', 1, '11:00:00')],
      activityCounts: { A: 1, B: 1 },
    })
    expect(rewardsOfCompletion(i, 'B')).toEqual({ daily: 0, lesson: 3, bonus: null })
    expect(rewardsOfCompletion(i, 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
  })

  it('the answer just before the last activity does not take the daily star away', () => {
    const i = input({
      completions: [done('A', 1, '10:00:01')],
      attempts: [{ lessonId: 'A', at: at(1, '10:00:00') }],
      activityCounts: { A: 1 },
    })
    expect(rewardsOfCompletion(i, 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
  })

  it('the third day in a row adds the streak bonus line', () => {
    const i = input({ ...lessonPerDay([1, 2, 3]), now: at(3, '20:00:00') })
    expect(rewardsOfCompletion(i, 'L3')).toEqual({ daily: 1, lesson: 3, bonus: { stars: 3, days: 3 } })
    expect(rewardsOfCompletion(i, 'L2')).toEqual({ daily: 1, lesson: 3, bonus: null })
  })

  // A wrong last answer completes the lesson, and "Try again" stores one more attempt after it.
  const retried = (day: number, time: string, over: Partial<OceanInput> = {}) =>
    input({
      completions: [done('A', 1, '10:00:01')],
      attempts: [
        { lessonId: 'A', at: at(1, '10:00:00') },
        { lessonId: 'A', at: at(day, time) },
      ],
      activityCounts: { A: 1, B: 1 },
      now: at(day, '23:59:59'),
      ...over,
    })

  it('a retry the same day belongs to the completion and keeps its rewards', () => {
    expect(rewardsOfCompletion(retried(1, '10:00:20'), 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
    expect(rewardsOfCompletion(retried(1, '22:00:00'), 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
  })

  it('a retry the same day keeps the streak bonus', () => {
    const days = lessonPerDay([1, 2, 3])
    const i = input({ ...days, attempts: [{ lessonId: 'L3', at: at(3, '10:00:20') }], now: at(3, '20:00:00') })
    expect(rewardsOfCompletion(i, 'L3')).toEqual({ daily: 1, lesson: 3, bonus: { stars: 3, days: 3 } })
  })

  it('a repeat on a later day shows the daily star when the day is new, and never the lesson reward', () => {
    expect(rewardsOfCompletion(retried(2, '10:00:00'), 'A')).toEqual({ daily: 1, lesson: 0, bonus: null })
    const counted = retried(2, '10:00:00', { ratings: [{ at: at(2, '08:00:00') }] })
    expect(rewardsOfCompletion(counted, 'A')).toEqual(none)
  })

  it('a retry after midnight is a repeat, in the zone of the organization', () => {
    // 17:00 UTC is midnight in Ho Chi Minh City: the same two moments are one day in UTC.
    const over = { completions: [done('A', 1, '16:59:50')], attempts: [{ lessonId: 'A', at: at(1, '17:00:10') }] }
    expect(rewardsOfCompletion(retried(1, '', over), 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
    const there = retried(1, '', { ...over, timeZone: 'Asia/Ho_Chi_Minh' })
    expect(rewardsOfCompletion(there, 'A')).toEqual({ daily: 1, lesson: 0, bonus: null })
  })

  it('lists no star of another lesson that was finished between two answers', () => {
    // B ends between the completion of A and its retry.
    const between = { completions: [done('A', 1, '10:00:01'), done('B', 1, '11:00:00')] }
    expect(rewardsOfCompletion(retried(1, '12:00:00', between), 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
    // B ends between the first answer of A and its completion.
    const inside = { completions: [done('B', 1, '10:00:00'), done('A', 1, '12:00:00')] }
    const i = retried(1, '12:00:20', { ...inside, attempts: [{ lessonId: 'A', at: at(1, '09:00:00') }] })
    expect(rewardsOfCompletion(i, 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
    // B ends during a repeat of A on a later day.
    const repeat = retried(2, '09:00:00', {
      completions: [done('A', 1), done('B', 2, '10:00:00')],
      attempts: [
        { lessonId: 'A', at: at(2, '09:00:00') },
        { lessonId: 'A', at: at(2, '11:00:00') },
      ],
    })
    expect(rewardsOfCompletion(repeat, 'A')).toEqual({ daily: 1, lesson: 0, bonus: null })
  })

  it('a retry after an earlier lesson the same day lists the lesson reward and no daily star', () => {
    const i = retried(1, '10:00:20', { completions: [done('B', 1, '08:00:00'), done('A', 1, '10:00:01')] })
    expect(rewardsOfCompletion(i, 'A')).toEqual({ daily: 0, lesson: 3, bonus: null })
  })

  it('a retry changes no total', () => {
    const before = deriveOcean(retried(1, '10:00:00'))
    expect(deriveOcean(retried(1, '10:00:20'))).toEqual(before)
    expect(before.stars.total).toBe(4)
  })

  it('does not change when the member learns more afterwards', () => {
    const early = input({ ...lessonPerDay([1]) })
    const later = input({ ...lessonPerDay([1, 2, 3]), now: at(3, '20:00:00') })
    expect(rewardsOfCompletion(later, 'L1')).toEqual(rewardsOfCompletion(early, 'L1'))
  })

  it('a lesson finished across two days earns its reward on the second', () => {
    const i = input({
      completions: [done('A', 1, '10:00:00', 'a1'), done('A', 2, '10:00:00', 'a2')],
      activityCounts: { A: 2 },
      now: at(2, '20:00:00'),
    })
    expect(rewardsOfCompletion(i, 'A')).toEqual({ daily: 1, lesson: 3, bonus: null })
  })

  it('a lesson with no events earns nothing', () => {
    expect(rewardsOfCompletion(input({}), 'A')).toEqual(none)
  })
})

// E06-REQ-08.2: the greeting reads the last learning day and today, as day numbers in the organization's zone.
describe('deriveOcean learning days', () => {
  it('counts a day whose only learning is one review rating (E09-REQ-8)', () => {
    const o = deriveOcean(input({ ratings: [{ at: at(3) }], now: at(3, '20:00:00') }))
    expect(o).toMatchObject({ lastDay: dayOf(at(3)), streak: 1, stars: { daily: 1, total: 1 } })
  })

  it('joins ratings to the days of answers into one streak (E09-REQ-8)', () => {
    const o = deriveOcean(
      input({
        attempts: [{ lessonId: 'A', at: at(1) }],
        ratings: [{ at: at(2) }, { at: at(3) }],
        now: at(3, '20:00:00'),
      }),
    )
    expect(o.streak).toBe(3)
    expect(o.stars.bonus).toBe(3)
  })

  const dayOf = (iso: string) => Math.floor(Date.parse(iso) / 86_400_000)

  it('reports no last day before any learning', () => {
    expect(deriveOcean(input({ now: at(5) }))).toMatchObject({ lastDay: null, today: dayOf(at(5)) })
  })

  it('reports the newest learning day, from an answer or a completed activity', () => {
    const o = deriveOcean(
      input({
        completions: [done('A', 2)],
        attempts: [{ lessonId: 'A', at: at(4) }],
        activityCounts: { A: 1 },
        now: at(6),
      }),
    )
    expect(o.lastDay).toBe(dayOf(at(4)))
    expect(o.today).toBe(dayOf(at(6)))
  })

  it('counts the day in the zone, not in UTC', () => {
    // 20:00 UTC on the 3rd is already the 4th in Ho Chi Minh City.
    const o = deriveOcean(
      input({
        completions: [done('A', 3, '20:00:00')],
        activityCounts: { A: 1 },
        timeZone: 'Asia/Ho_Chi_Minh',
        now: at(4, '01:00:00'),
      }),
    )
    expect(o.lastDay).toBe(dayOf(at(4)))
    expect(o.lastDay).toBe(o.today)
  })
})

describe('deriveOcean review star (E09)', () => {
  it('a day whose review ended earns one star on top of the daily star', () => {
    const o = deriveOcean(
      input({
        ratings: [{ at: at(3, '09:00:00') }, { at: at(3, '09:05:00'), endsReview: true }],
        now: at(3, '20:00:00'),
      }),
    )
    expect(o.stars).toEqual({ daily: 1, lesson: 0, review: 1, bonus: 0, total: 2 })
  })

  it('a day stopped midway earns none', () => {
    const o = deriveOcean(
      input({ ratings: [{ at: at(3), endsReview: false }, { at: at(3, '11:00:00') }], now: at(3, '20:00:00') }),
    )
    expect(o.stars.review).toBe(0)
  })

  it('two flagged ratings on one local day earn one star; another day earns another', () => {
    const o = deriveOcean(
      input({
        ratings: [
          { at: at(3, '09:00:00'), endsReview: true },
          { at: at(3, '18:00:00'), endsReview: true },
          { at: at(4), endsReview: true },
        ],
        now: at(4, '20:00:00'),
      }),
    )
    expect(o.stars.review).toBe(2)
  })

  it('the day is the local day: two flags around UTC midnight in Ho Chi Minh are one day', () => {
    const o = deriveOcean(
      input({
        ratings: [
          { at: at(3, '18:00:00'), endsReview: true },
          { at: at(3, '20:00:00'), endsReview: true },
        ],
        timeZone: 'Asia/Ho_Chi_Minh',
        now: at(4, '01:00:00'),
      }),
    )
    expect(o.stars.review).toBe(1)
  })

  it('adds to the daily and lesson stars in the total', () => {
    const o = deriveOcean(
      input({ ...lessonPerDay([1]), ratings: [{ at: at(1, '15:00:00'), endsReview: true }], now: at(1, '20:00:00') }),
    )
    expect(o.stars).toEqual({ daily: 1, lesson: 3, review: 1, bonus: 0, total: 5 })
  })
})

describe('deriveOcean extra steps (retired by a lesson update, or optional)', () => {
  const retired = { ...done('A', 2, undefined, 'A-old'), extra: true as const }
  const completions = [done('A', 1), retired]

  it('keeps stars and learning days when a finished lesson has a replaced step', () => {
    const before = deriveOcean(
      input({ completions: [done('A', 1), done('A', 2, undefined, 'A-old')], activityCounts: { A: 2 }, now: at(2) }),
    )
    // The update gives the member a row for the new step, dated as their newest old one.
    const after = deriveOcean(
      input({ completions: [...completions, done('A', 2, undefined, 'A-new')], activityCounts: { A: 2 }, now: at(2) }),
    )
    expect(after.stars).toEqual(before.stars)
    expect(after.lastDay).toBe(before.lastDay)
  })

  it('does not count an extra step toward finishing the lesson, and counts it as a learning day', () => {
    const o = deriveOcean(input({ completions, activityCounts: { A: 2 }, now: at(2) }))
    expect(o.lessons).toEqual([])
    expect(o.stars).toMatchObject({ daily: 2, lesson: 0 })
  })
})
