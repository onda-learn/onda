// My Ocean rules (E06-REQ-01 to 04) as one pure function over timestamps and a time zone.
// Nothing is stored: stars and corals are derived from the member's own completions and answers.

export type OceanInput = {
  // One row per completed activity (`activity_progress`).
  completions: StepCompletion[]
  // One row per submitted answer (`question_attempts`).
  attempts: { lessonId: string; at: string }[]
  // One row per review rating (`review_ratings`). A rated item counts as learning that day (E09-REQ-8).
  ratings?: { at: string; endsReview?: boolean }[]
  // Required activities in use per lesson, removed lessons included. A lesson is complete when all of them are.
  activityCounts: Record<string, number>
  // IANA name of the organization's time zone.
  timeZone: string
  now: string
}

// `extra`: an optional step, or one an update of the lesson replaced. It was learning, and it does not count toward the lesson.
export type StepCompletion = { lessonId: string; activityId: string; at: string; extra?: true }

export type Stars = { daily: number; lesson: number; review: number; bonus: number; total: number }
// `lastDay` and `today` are learning-day numbers in the organization's zone. `lastDay` is null before any learning.
export type Ocean = {
  stars: Stars
  streak: number
  lessons: { lessonId: string; completedAt: string }[]
  bonuses: Bonus[]
  lastDay: number | null
  today: number
}
export type Bonus = { key: string; days: number; stars: number }
export type Rewards = { daily: number; lesson: number; bonus: { stars: number; days: number } | null }

// `finished` holds the ids of every lesson the member finished, the first finished first.
export type Completion = { rewards: Rewards; finished: string[] }

export const DAILY_STAR = 1
export const LESSON_STARS = 3
// One for each day whose review ended (E09). The rating that ends it carries `endsReview`.
export const REVIEW_STAR = 1
// Consecutive learning days, and the stars each earns once per streak (E06-REQ-02.3).
export const STREAK_BONUSES = [
  [3, 3],
  [7, 10],
  [14, 30],
  [30, 100],
  [90, 300],
  [365, 1200],
] as const

const DAY_MS = 86_400_000

// The learning day as a whole number, so consecutive days differ by 1. `Intl` knows the zone's rules.
function dayNumber(iso: string | number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(iso))
  // react-doctor-disable-next-line react-doctor/no-non-null-assertion-on-maybe-undefined-result -- these date options always give every part
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value)
  return Date.UTC(n('year'), n('month') - 1, n('day')) / DAY_MS
}

export function deriveOcean({ completions, attempts, ratings = [], activityCounts, timeZone, now }: OceanInput): Ocean {
  const until = Date.parse(now)
  const known = <T extends { at: string }>(rows: T[]) => rows.filter((r) => Date.parse(r.at) <= until)

  // A day is a learning day when it holds a completed activity, a submitted answer or a review rating.
  const days = [
    ...new Set([...known(completions), ...known(attempts), ...known(ratings)].map((e) => dayNumber(e.at, timeZone))),
  ].sort((a, b) => a - b)

  // Runs of consecutive days. Each run earns its bonuses once.
  const runs: { start: number; length: number }[] = []
  for (const d of days) {
    const last = runs.at(-1)
    if (last && last.start + last.length === d) last.length++
    else runs.push({ start: d, length: 1 })
  }
  const bonuses = runs.flatMap((r) =>
    STREAK_BONUSES.filter(([length]) => r.length >= length).map(([length, stars]): Bonus => ({
      key: `${r.start}:${length}`,
      days: length,
      stars,
    })),
  )

  // Streak: the run that ends today or yesterday.
  const today = dayNumber(until, timeZone)
  const lastRun = runs.at(-1)
  const streak = lastRun && lastRun.start + lastRun.length - 1 >= today - 1 ? lastRun.length : 0

  // A lesson is complete when each of its required activities has a row; it completed when the last of them did.
  const firstDone = new Map<string, Map<string, string>>()
  for (const c of known(completions)) {
    if (c.extra) continue
    const byActivity = firstDone.get(c.lessonId) ?? new Map<string, string>()
    const earlier = byActivity.get(c.activityId)
    if (earlier === undefined || Date.parse(c.at) < Date.parse(earlier)) byActivity.set(c.activityId, c.at)
    firstDone.set(c.lessonId, byActivity)
  }
  const lessons = [...firstDone]
    .filter(([id, byActivity]) => (activityCounts[id] ?? 0) > 0 && byActivity.size >= activityCounts[id]!)
    .map(([lessonId, byActivity]) => ({
      lessonId,
      completedAt: [...byActivity.values()].sort((a, b) => Date.parse(b) - Date.parse(a))[0]!,
    }))
    .sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) || a.lessonId.localeCompare(b.lessonId))

  const daily = days.length * DAILY_STAR
  const review =
    new Set(
      known(ratings)
        .filter((r) => r.endsReview)
        .map((r) => dayNumber(r.at, timeZone)),
    ).size * REVIEW_STAR
  const lesson = lessons.length * LESSON_STARS
  const bonus = bonuses.reduce((sum, b) => sum + b.stars, 0)
  return {
    stars: { daily, lesson, review, bonus, total: daily + lesson + review + bonus },
    streak,
    lessons,
    bonuses,
    lastDay: days.at(-1) ?? null,
    today,
  }
}

// What the learning of one lesson added, for its summary. The visit is the lesson's moments on its last learning day.
// On the day the lesson was completed they all belong to the completion, so a retry of the last question keeps the rewards.
// On a later day they are a repeat: it earns the daily star when that day is new, and no lesson reward.
export function rewardsOfCompletion(input: OceanInput, lessonId: string): Rewards {
  const completed = deriveOcean(input).lessons.find((l) => l.lessonId === lessonId)
  if (!completed) return { daily: 0, lesson: 0, bonus: null }

  const dayOf = (e: { at: string }) => dayNumber(e.at, input.timeZone)
  const mine = [...input.completions, ...input.attempts].filter(
    (e) => e.lessonId === lessonId && Date.parse(e.at) <= Date.parse(input.now),
  )
  const day = Math.max(...mine.map(dayOf))
  const visit = mine.filter((e) => dayOf(e) === day).map((e) => Date.parse(e.at))
  const upTo = (limit: number, inclusive: boolean) => {
    const keep = <T extends { at: string }>(rows: T[]) =>
      rows.filter((r) => (inclusive ? Date.parse(r.at) <= limit : Date.parse(r.at) < limit))
    return deriveOcean({
      ...input,
      completions: keep(input.completions),
      attempts: keep(input.attempts),
      ratings: keep(input.ratings ?? []),
      now: new Date(limit).toISOString(),
    })
  }
  const after = upTo(Math.max(...visit), true)
  const before = upTo(Math.min(...visit), false)

  const earlier = new Set(before.bonuses.map((b) => b.key))
  const gained = after.bonuses.filter((b) => !earlier.has(b.key)).at(-1)
  return {
    daily: after.stars.daily - before.stars.daily,
    // Never the difference of the totals: another lesson can end during the visit.
    lesson: day === dayOf({ at: completed.completedAt }) ? LESSON_STARS : 0,
    bonus: gained ? { stars: gained.stars, days: gained.days } : null,
  }
}
