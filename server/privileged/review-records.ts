import { requireActiveMember } from '@/server/auth/active-member'
import { singleChoiceQuestionSchema } from '@/server/lessons/lesson-content'
import { scoreAnswer, type Deps } from '@/server/privileged/learning-records'
import { systemClock, type Clock } from '@/server/review/clock'
import { dayBounds } from '@/server/review/local-day'
import { scheduleReview, type ReviewRating } from '@/server/review/schedule-review'
import { fail, ok, type ErrorCode, type Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'

// Daily review (E09, ADR-0026). The server scores, schedules and writes; the browser sends only an answer or a rating.
// A reading goes through the member client, so RLS decides whose rows it sees. A write is one Postgres function, so a
// rating and the item's new state land together.
export type ReviewDeps = Deps & { clock?: Clock }

export type ReviewCard =
  | {
      itemId: string
      lessonId: string
      kind: 'question'
      question: { id: string; prompt: string; choices: { id: string; text: string }[] }
    }
  | { itemId: string; lessonId: string; kind: 'flashcard'; flashcardId: string; front: string; back: string }
// What a rating returns: the rating and the item's next return, as stored, and whether it earned the day's review star.
export type Rated = { rating: ReviewRating; dueAt: string; starEarned: boolean }

const ratings = ['again', 'hard', 'good', 'easy'] as const
const refusals: Record<string, ErrorCode> = {
  '23505': 'conflict',
  '23514': 'invalid',
  [sqlstates.reviewItemMissing]: 'not_found',
  [sqlstates.reviewItemNotDue]: 'conflict',
  [sqlstates.reviewDayFull]: 'conflict',
  [sqlstates.reviewLessonGone]: 'not_found',
}

// The raw error stays in the server log. The caller gets a registry code only.
function failure(where: string, error: { code?: string; message: string }): Result<never> {
  const code = refusals[error.code ?? '']
  if (code) return fail(code)
  console.error(`review-records ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

const clockOf = (deps: ReviewDeps) => deps.clock ?? systemClock()

export async function readReviewSession(deps: ReviewDeps, memberId: string): Promise<Result<ReviewCard[]>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const clock = clockOf(deps)
  const now = clock.now()
  const day = dayBounds(now, clock.timeZone)
  const { data, error } = await deps.member.rpc('review_session', {
    p_now: now.toISOString(),
    p_day_start: day.start.toISOString(),
    p_day_end: day.end.toISOString(),
  })
  if (error) return failure('session', error)

  const cards: ReviewCard[] = []
  for (const row of data) {
    if (row.flashcard_id !== null && row.front !== null && row.back !== null) {
      cards.push({
        itemId: row.item_id,
        lessonId: row.lesson_id,
        kind: 'flashcard',
        flashcardId: row.flashcard_id,
        front: row.front,
        back: row.back,
      })
      continue
    }
    const question = singleChoiceQuestionSchema.safeParse(row.question)
    if (row.question_id === null || !question.success) continue
    cards.push({
      itemId: row.item_id,
      lessonId: row.lesson_id,
      kind: 'question',
      question: {
        id: row.question_id,
        prompt: question.data.prompt,
        choices: question.data.choices.map((c) => ({ id: c.id, text: c.text })),
      },
    })
  }
  return ok(cards)
}

type Item = { id: string; question_id: string | null; flashcard_id: string | null; due_at: string; schedule: unknown }

async function readItem({ member }: ReviewDeps, itemId: string): Promise<Result<Item>> {
  const { data, error } = await member
    .from('review_items')
    .select('id, question_id, flashcard_id, due_at, schedule')
    .eq('id', itemId)
    .maybeSingle()
  if (error) return failure('readItem', error)
  return data ? ok(data) : fail('not_found')
}

// Computes the new state, then stores it with the rating. A stored rating with the same id is returned as stored, and
// the function ignores the state sent with it. The function re-checks the item, the day and the limit under a lock, so a race cannot slip past.
async function storeRating(
  deps: ReviewDeps,
  memberId: string,
  item: Item,
  input: { ratingId: string; rating: ReviewRating; attemptId: string | null },
): Promise<Result<Rated>> {
  const clock = clockOf(deps)
  const earlier = await deps.member
    .from('review_ratings')
    .select('review_item_id')
    .eq('id', input.ratingId)
    .maybeSingle()
  if (earlier.error) return failure('storeRating earlier', earlier.error)
  const now = clock.now()
  const next =
    earlier.data?.review_item_id === item.id
      ? { schedule: item.schedule, dueAt: new Date(item.due_at) }
      : await scheduleReview({
          itemId: item.id,
          state: item.schedule,
          rating: input.rating,
          now,
          timeZone: clock.timeZone,
        })
  const day = dayBounds(now, clock.timeZone)
  const { data, error } = await deps.service.rpc('store_review_rating', {
    p_id: input.ratingId,
    p_member: memberId,
    p_item: item.id,
    p_rating: input.rating,
    p_attempt: input.attemptId ?? undefined,
    p_schedule: next.schedule as never,
    p_due_at: next.dueAt.toISOString(),
    p_now: now.toISOString(),
    p_day_start: day.start.toISOString(),
    p_day_end: day.end.toISOString(),
  })
  if (error) return failure('storeRating', error)
  const stored = data as { rating: ReviewRating; due_at: string; earns_star: boolean }
  return ok({ rating: stored.rating, dueAt: stored.due_at, starEarned: stored.earns_star })
}

const isRating = (value: unknown): value is ReviewRating => ratings.includes(value as ReviewRating)

export type AnswerResult = {
  isCorrect: boolean
  explanation: string
  rating: ReviewRating | null
  dueAt: string | null
  starEarned: boolean
}

// The server scores the answer and stores the attempt as in a lesson. A wrong answer is rated `again` in this call. A
// correct one waits for `rateReviewAnswer`, and the item stays due until then. The attempt id doubles as the id of the
// `again` rating, so a retry stores nothing twice.
export async function answerReviewQuestion(
  deps: ReviewDeps,
  memberId: string,
  input: { itemId: string; attemptId: string; choiceId: string },
): Promise<Result<AnswerResult>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const item = await readItem(deps, input.itemId)
  if (!item.success) return item
  if (item.data.question_id === null) return fail('invalid')
  if (new Date(item.data.due_at) > clockOf(deps).now()) return fail('conflict')

  const scored = await scoreAnswer(deps, memberId, {
    attemptId: input.attemptId,
    questionId: item.data.question_id,
    choiceId: input.choiceId,
  })
  if (!scored.success) return scored
  const { isCorrect, explanation } = scored.data
  if (isCorrect) return ok({ isCorrect, explanation, rating: null, dueAt: null, starEarned: false })

  const rated = await storeRating(deps, memberId, item.data, {
    ratingId: input.attemptId,
    rating: 'again',
    attemptId: input.attemptId,
  })
  return rated.success
    ? ok({
        isCorrect,
        explanation,
        rating: rated.data.rating,
        dueAt: rated.data.dueAt,
        starEarned: rated.data.starEarned,
      })
    : rated
}

// After a correct answer: how it felt. The attempt must be the member's own correct attempt at the item's question.
export async function rateReviewAnswer(
  deps: ReviewDeps,
  memberId: string,
  input: { ratingId: string; attemptId: string; rating: 'hard' | 'good' | 'easy' },
): Promise<Result<Rated>> {
  if (!['hard', 'good', 'easy'].includes(input.rating)) return fail('invalid')
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const attempt = await deps.member
    .from('question_attempts')
    .select('question_id, is_correct')
    .eq('id', input.attemptId)
    .eq('member_id', memberId)
    .maybeSingle()
  if (attempt.error) return failure('rateReviewAnswer attempt', attempt.error)
  if (!attempt.data) return fail('not_found')
  if (!attempt.data.is_correct) return fail('invalid')
  const found = await deps.member
    .from('review_items')
    .select('id, question_id, flashcard_id, due_at, schedule')
    .eq('question_id', attempt.data.question_id)
    .maybeSingle()
  if (found.error) return failure('rateReviewAnswer item', found.error)
  if (!found.data) return fail('not_found')
  return storeRating(deps, memberId, found.data, {
    ratingId: input.ratingId,
    rating: input.rating,
    attemptId: input.attemptId,
  })
}

export async function rateFlashcard(
  deps: ReviewDeps,
  memberId: string,
  input: { ratingId: string; itemId: string; rating: ReviewRating },
): Promise<Result<Rated>> {
  if (!isRating(input.rating)) return fail('invalid')
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const item = await readItem(deps, input.itemId)
  if (!item.success) return item
  if (item.data.flashcard_id === null) return fail('invalid')
  return storeRating(deps, memberId, item.data, { ratingId: input.ratingId, rating: input.rating, attemptId: null })
}
