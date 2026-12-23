import { DefaultScheduler, Rating } from 'ts-fsrs'
import { localMidnight } from '@/server/review/local-day'

// The only module that imports `ts-fsrs` (ADR-0026). A lint rule keeps it so.
export type ReviewRating = 'again' | 'hard' | 'good' | 'easy'

const grades = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy } as const

// FSRS-6, not the library's default FSRS-7: FSRS-7 returns an item rated again within seconds. Short steps are off,
// so no item returns on the day it was rated. Fuzz is on and seeded by the rating time, so a replay gives the same state.
const scheduler = DefaultScheduler({
  version: 'FSRS-6',
  desiredRetention: 0.9,
  enableShortTerm: false,
  enableFuzz: true,
})

type Stored = Record<string, unknown>
export type ScheduleInput = { itemId: string; state: unknown; rating: ReviewRating; now: Date; timeZone: string }

// Given an item's state, a rating and a time, returns the new state and the next return: the start of the local day
// that the scheduler picked. `state` is `{}` for an item with no rating yet, else a state this function returned.
export async function scheduleReview({
  itemId,
  state,
  rating,
  now,
  timeZone,
}: ScheduleInput): Promise<{ schedule: Stored; dueAt: Date }> {
  const fsrs = await scheduler
  const stored = state as Stored
  const fresh = fsrs.newCard({ now, cardId: itemId })
  const card =
    Object.keys(stored).length === 0
      ? fresh
      : ({
          ...stored,
          dueAt: new Date(stored.dueAt as string),
          lastReviewAt: new Date(stored.lastReviewAt as string),
        } as typeof fresh)
  const next = fsrs.review({ card, grade: grades[rating], now }).card
  const days = Math.max(1, Math.round(next.scheduledDays))
  // react-doctor-disable-next-line react-doctor/no-json-parse-stringify-clone -- the stored state is JSON, so dates must become strings
  return { schedule: JSON.parse(JSON.stringify(next)) as Stored, dueAt: localMidnight(now, timeZone, days) }
}
