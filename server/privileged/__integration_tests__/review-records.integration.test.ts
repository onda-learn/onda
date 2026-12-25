import { beforeAll, describe, expect, it } from 'vitest'
import { deriveOcean } from '@/features/ocean/services/derive-ocean'
import { completeActivity, scoreAnswer } from '@/server/privileged/learning-records'
import { readOceanFacts } from '@/server/privileged/ocean-reads'
import {
  answerReviewQuestion,
  rateFlashcard,
  rateReviewAnswer,
  readReviewSession,
  type ReviewDeps,
} from '@/server/privileged/review-records'
import { scheduleReview, type ReviewRating } from '@/server/review/schedule-review'
import {
  newCaller,
  draftLesson,
  insert,
  newFlashcard,
  publish,
  service,
  share,
  videoContent,
  type Caller,
} from '@/tests/support/onda-db'

const DAY = 86_400_000
// The injected clock. A test moves it; nothing sleeps.
const T0 = new Date()
const clockAt = (days: number) => ({ now: () => new Date(T0.getTime() + days * DAY), timeZone: 'UTC' })
const deps = (who: Caller, days = 0): ReviewDeps => ({ member: who.client, service, clock: clockAt(days) })
const midnightAfter = (days: number) => new Date(Math.floor(T0.getTime() / DAY) * DAY + (days + 1) * DAY)

let admin: Caller
beforeAll(async () => {
  admin = await newCaller({ is_admin: true })
})

type Lesson = {
  lessonId: string
  videoId: string
  quizId: string
  questions: { id: string; right: string; wrong: string }[]
  flashcards: string[]
}

// A published lesson with a Video, a Quiz of `questions` questions and `flashcards` flashcards.
async function lesson(questions: number, flashcards = 0, shared = false): Promise<Lesson> {
  const lessonId = await draftLesson()
  const videoId = (
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, content: videoContent })
  ).id as string
  // The Quiz asks all its questions, so it is finished only once each one is answered.
  const shown = { questions_shown: Math.max(questions, 1) }
  const quizId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2, content: shown }))
    .id as string
  const qs: Lesson['questions'] = []
  for (let position = 1; position <= questions; position++) {
    const [right, wrong] = [crypto.randomUUID(), crypto.randomUUID()]
    const content = {
      prompt: `Question ${position}`,
      choices: [
        { id: right, text: 'Right' },
        { id: wrong, text: 'Wrong' },
      ],
    }
    const id = (
      await insert('quiz_questions', {
        activity_id: quizId,
        lesson_id: lessonId,
        kind: 'single_choice',
        position,
        content,
      })
    ).id as string
    await insert('quiz_question_keys', {
      question_id: id,
      lesson_id: lessonId,
      key: { correct_choice_id: right, explanations: { [right]: 'yes', [wrong]: 'no' } },
    })
    qs.push({ id, right, wrong })
  }
  const cards: string[] = []
  for (let position = 1; position <= flashcards; position++) cards.push(await newFlashcard(lessonId, position))
  if (shared) await share(lessonId)
  else await publish(lessonId, admin.id)
  return { lessonId, videoId, quizId, questions: qs, flashcards: cards }
}

const answer = (who: Caller, l: Lesson, q: number, right: boolean, days = 0) =>
  scoreAnswer(deps(who, days), who.id, {
    attemptId: crypto.randomUUID(),
    questionId: l.questions[q]!.id,
    choiceId: right ? l.questions[q]!.right : l.questions[q]!.wrong,
  })

// Finishes a lesson in the lesson flow: the video ends, every question is answered right.
async function finish(who: Caller, l: Lesson, days = 0) {
  await completeActivity(deps(who, days), who.id, { activityId: l.videoId })
  for (let q = 0; q < l.questions.length; q++) await answer(who, l, q, true, days)
}

const items = async (who: Caller, l?: Lesson) => {
  const q = service
    .from('review_items')
    .select('id, question_id, flashcard_id, due_at, schedule, last_rated_at')
    .eq('member_id', who.id)
  return (await (l ? q.eq('lesson_id', l.lessonId) : q)).data ?? []
}
const ratings = async (who: Caller) =>
  (
    await service
      .from('review_ratings')
      .select('id, review_item_id, rating, attempt_id, created_at')
      .eq('member_id', who.id)
      .order('created_at')
  ).data ?? []
const itemOf = async (who: Caller, target: { question_id?: string; flashcard_id?: string }) =>
  (await service.from('review_items').select('id, due_at').eq('member_id', who.id).match(target).single()).data!
const session = async (who: Caller, days: number) => {
  const r = await readReviewSession(deps(who, days), who.id)
  if (!r.success) throw new Error(`session: ${r.error}`)
  return r.data
}

describe('items on completion (E09-REQ-3)', () => {
  it('creates an item per question and per flashcard, due the next day, once', async () => {
    const who = await newCaller()
    const l = await lesson(2, 3)
    await finish(who, l)
    const first = await items(who, l)
    expect(first).toHaveLength(5)
    for (const i of first) expect(new Date(i.due_at as string)).toEqual(midnightAfter(0))
    expect(
      first
        .filter((i) => i.flashcard_id)
        .map((i) => i.flashcard_id)
        .sort(),
    ).toEqual([...l.flashcards].sort())
    await finish(who, l, 1)
    expect(await items(who, l)).toHaveLength(5)
    expect(await items(await newCaller(), l)).toHaveLength(0)
  })

  it('makes items for the questions only when the lesson has no flashcard', async () => {
    const who = await newCaller()
    const l = await lesson(2)
    await finish(who, l)
    const made = await items(who, l)
    expect(made).toHaveLength(2)
    expect(made.every((i) => i.question_id && !i.flashcard_id)).toBe(true)
  })

  it('makes none before the lesson is finished', async () => {
    const who = await newCaller()
    const l = await lesson(2, 1)
    await completeActivity(deps(who), who.id, { activityId: l.videoId })
    await answer(who, l, 0, true)
    expect(await items(who, l)).toHaveLength(0)
  })

  it('follows the organization time zone', async () => {
    const who = await newCaller()
    const l = await lesson(1)
    const tz = {
      member: who.client,
      service,
      clock: { now: () => new Date('2026-01-01T20:00:00Z'), timeZone: 'Asia/Ho_Chi_Minh' },
    }
    await completeActivity(tz, who.id, { activityId: l.videoId })
    await scoreAnswer(tz, who.id, {
      attemptId: crypto.randomUUID(),
      questionId: l.questions[0]!.id,
      choiceId: l.questions[0]!.right,
    })
    expect(new Date((await items(who, l))[0]!.due_at as string).toISOString()).toBe('2026-01-02T17:00:00.000Z')
  })

  it('leaves the schedule alone when an answer is sent through the older review list', async () => {
    const who = await newCaller()
    const l = await lesson(1, 1)
    await finish(who, l)
    const before = await items(who, l)
    await answer(who, l, 0, false, 3)
    expect(await items(who, l)).toEqual(before)
    expect(await ratings(who)).toEqual([])
  })
})

describe('today’s session (E09-REQ-4)', () => {
  it('returns at most three due items, then fewer after each rating, with no key', async () => {
    const who = await newCaller()
    const [a, b] = [await lesson(2, 2), await lesson(2, 2)]
    await finish(who, a)
    await finish(who, b)
    expect(await items(who)).toHaveLength(8)
    expect(await session(who, 0)).toEqual([])

    const first = await session(who, 1)
    expect(first).toHaveLength(3)
    const text = JSON.stringify(first)
    for (const forbidden of ['correct_choice_id', 'explanations', 'is_correct', 'key'])
      expect(text).not.toContain(forbidden)
    for (const card of first) {
      if (card.kind === 'question')
        expect(card.question.choices.map((x) => Object.keys(x).sort())).toEqual([
          ['id', 'text'],
          ['id', 'text'],
        ])
      else
        expect(card).toMatchObject({ front: expect.stringContaining('Front'), back: expect.stringContaining('Back') })
    }

    const flash = first.filter((x) => x.kind === 'flashcard')
    const pickTwo =
      flash.length >= 2 ? flash.slice(0, 2) : [...flash, ...first.filter((x) => x.kind === 'question')].slice(0, 2)
    for (const card of pickTwo) {
      const r =
        card.kind === 'flashcard'
          ? await rateFlashcard(deps(who, 1), who.id, {
              ratingId: crypto.randomUUID(),
              itemId: card.itemId,
              rating: 'good',
            })
          : await answerReviewQuestion(deps(who, 1), who.id, {
              itemId: card.itemId,
              attemptId: crypto.randomUUID(),
              choiceId: card.question.choices[0]!.id,
            })
      expect(r.success).toBe(true)
    }
    // Two items rated today (a question answered wrong or right-without-rating may not count): count the stored ratings.
    const rated = new Set((await ratings(who)).map((r) => r.review_item_id)).size
    expect((await session(who, 1)).length).toBe(3 - rated)
  })

  // E09-REQ-24: leaving after one item keeps its rating; the rest stay due.
  it('keeps the rating of the first item when the learner leaves, and offers the other two', async () => {
    const who = await newCaller()
    const l = await lesson(1, 2)
    await finish(who, l)
    const first = await session(who, 1)
    expect(first).toHaveLength(3)
    const card = first[0]!
    const done =
      card.kind === 'flashcard'
        ? await rateFlashcard(deps(who, 1), who.id, {
            ratingId: crypto.randomUUID(),
            itemId: card.itemId,
            rating: 'good',
          })
        : await answerReviewQuestion(deps(who, 1), who.id, {
            itemId: card.itemId,
            attemptId: crypto.randomUUID(),
            choiceId: l.questions[0]!.wrong,
          })
    expect(done.success).toBe(true)
    const back = await session(who, 1)
    expect(back.map((c) => c.itemId).sort()).toEqual(
      first
        .slice(1)
        .map((c) => c.itemId)
        .sort(),
    )
  })

  it('brings the longest-waiting items first', async () => {
    const who = await newCaller()
    const [a, b] = [await lesson(2, 2), await lesson(2, 2)]
    await finish(who, a, 0)
    await finish(who, b, 2)
    const ids = new Set((await items(who, a)).map((i) => i.id))
    const got = await session(who, 3)
    expect(got).toHaveLength(3)
    for (const card of got) expect(ids.has(card.itemId)).toBe(true)
  })

  it('shuffles the order', async () => {
    const who = await newCaller()
    await finish(who, await lesson(3))
    const orders = new Set<string>()
    for (let i = 0; i < 25; i++) orders.add((await session(who, 1)).map((x) => x.itemId).join())
    expect(orders.size).toBeGreaterThan(1)
  })

  it('leaves out the items of a deleted lesson and returns no count', async () => {
    const who = await newCaller()
    const [kept, gone] = [await lesson(2), await lesson(2)]
    await finish(who, kept)
    await finish(who, gone)
    await service.from('lessons').update({ is_deleted: true }).eq('id', gone.lessonId)
    const got = await session(who, 1)
    expect(got).toHaveLength(2)
    expect(got.every((x) => x.lessonId === kept.lessonId)).toBe(true)
    expect(Object.keys(got[0]!).sort()).not.toContain('count')
  })

  it('counts a shared lesson like a published one (E11-REQ-44)', async () => {
    const who = await newCaller()
    const l = await lesson(2, 1, true)
    await finish(who, l)
    expect(await items(who, l)).toEqual([])
    expect((await who.client.rpc('accept_lesson_share', { p_lesson: l.lessonId })).error).toBeNull()
    await finish(who, l)
    expect(await items(who, l)).toHaveLength(3)
    const got = await session(who, 1)
    expect(got).toHaveLength(3)
    const rated = await rateFlashcard(deps(who, 1), who.id, {
      ratingId: crypto.randomUUID(),
      itemId: got.find((x) => x.kind === 'flashcard')!.itemId,
      rating: 'good',
    })
    expect(rated.success).toBe(true)
  })

  it('returns only the caller’s own items', async () => {
    const [who, other] = [await newCaller(), await newCaller()]
    await finish(who, await lesson(2))
    expect(await session(other, 1)).toEqual([])
  })
})

describe('rating a question (E09-REQ-5)', () => {
  async function setup() {
    const who = await newCaller()
    const l = await lesson(2)
    await finish(who, l)
    const item = await itemOf(who, { question_id: l.questions[0]!.id })
    return { who, l, item }
  }
  const choose = (l: Lesson, right: boolean) => (right ? l.questions[0]!.right : l.questions[0]!.wrong)

  it('stores again for a wrong answer in the same call and moves the item to a later day', async () => {
    const { who, l, item } = await setup()
    const attemptId = crypto.randomUUID()
    const r = await answerReviewQuestion(deps(who, 1), who.id, {
      itemId: item.id as string,
      attemptId,
      choiceId: choose(l, false),
    })
    expect(r).toMatchObject({ success: true, data: { isCorrect: false, explanation: 'no', rating: 'again' } })
    expect(await ratings(who)).toMatchObject([{ rating: 'again', attempt_id: attemptId }])
    const after = await itemOf(who, { question_id: l.questions[0]!.id })
    expect(new Date(after.due_at as string).getTime()).toBeGreaterThanOrEqual(midnightAfter(1).getTime())
  })

  it('keeps a correct answer due until it is rated, then stores hard with its attempt', async () => {
    const { who, l, item } = await setup()
    const attemptId = crypto.randomUUID()
    const r = await answerReviewQuestion(deps(who, 1), who.id, {
      itemId: item.id as string,
      attemptId,
      choiceId: choose(l, true),
    })
    expect(r).toMatchObject({ success: true, data: { isCorrect: true, rating: null } })
    expect(await ratings(who)).toEqual([])
    expect((await session(who, 1)).map((x) => x.itemId)).toContain(item.id)

    const ratingId = crypto.randomUUID()
    expect(await rateReviewAnswer(deps(who, 1), who.id, { ratingId, attemptId, rating: 'hard' })).toMatchObject({
      success: true,
      data: { rating: 'hard' },
    })
    expect(await ratings(who)).toMatchObject([{ id: ratingId, rating: 'hard', attempt_id: attemptId }])
    expect((await session(who, 1)).map((x) => x.itemId)).not.toContain(item.id)
  })

  it('refuses a rating of a wrong attempt, of an unknown attempt and of another member’s attempt', async () => {
    const { who, l, item } = await setup()
    const wrongId = crypto.randomUUID()
    await answerReviewQuestion(deps(who, 1), who.id, {
      itemId: item.id as string,
      attemptId: wrongId,
      choiceId: choose(l, false),
    })
    const rate = (w: Caller, attemptId: string) =>
      rateReviewAnswer(deps(w, 1), w.id, { ratingId: crypto.randomUUID(), attemptId, rating: 'good' })
    expect(await rate(who, wrongId)).toEqual({ success: false, error: 'invalid' })
    expect(await rate(who, crypto.randomUUID())).toEqual({ success: false, error: 'not_found' })
    const stranger = await newCaller()
    expect(await rate(stranger, wrongId)).toEqual({ success: false, error: 'not_found' })
  })

  it('refuses an answer for an item that is not due, and stores no attempt', async () => {
    const { who, l, item } = await setup()
    const attemptId = crypto.randomUUID()
    expect(
      await answerReviewQuestion(deps(who, 0), who.id, {
        itemId: item.id as string,
        attemptId,
        choiceId: choose(l, false),
      }),
    ).toEqual({ success: false, error: 'conflict' })
    expect((await service.from('question_attempts').select('id').eq('id', attemptId)).data).toEqual([])
  })

  it('does not take a flashcard item as a question', async () => {
    const who = await newCaller()
    const l = await lesson(1, 1)
    await finish(who, l)
    const card = await itemOf(who, { flashcard_id: l.flashcards[0]! })
    expect(
      await answerReviewQuestion(deps(who, 1), who.id, {
        itemId: card.id as string,
        attemptId: crypto.randomUUID(),
        choiceId: l.questions[0]!.right,
      }),
    ).toEqual({ success: false, error: 'invalid' })
  })
})

describe('rating a flashcard (E09-REQ-6)', () => {
  it('stores each of the four ratings and returns the item to a later day', async () => {
    const who = await newCaller()
    const l = await lesson(1, 4)
    await finish(who, l)
    const ratingsInOrder: ReviewRating[] = ['again', 'hard', 'good', 'easy']
    // Only three distinct items fit in one day, so the fourth is rated the next day.
    for (const [i, rating] of ratingsInOrder.entries()) {
      const item = await itemOf(who, { flashcard_id: l.flashcards[i]! })
      const r = await rateFlashcard(deps(who, i < 3 ? 1 : 2), who.id, {
        ratingId: crypto.randomUUID(),
        itemId: item.id as string,
        rating,
      })
      expect(r).toMatchObject({ success: true, data: { rating } })
      const after = await itemOf(who, { flashcard_id: l.flashcards[i]! })
      expect(new Date(after.due_at as string).getTime()).toBeGreaterThan(midnightAfter(i < 3 ? 1 : 2).getTime() - 1)
    }
    expect((await ratings(who)).map((r) => r.rating).sort()).toEqual([...ratingsInOrder].sort())
  })

  it('refuses a question item and a rating that is not one of the four', async () => {
    const who = await newCaller()
    const l = await lesson(1, 1)
    await finish(who, l)
    const q = await itemOf(who, { question_id: l.questions[0]!.id })
    expect(
      await rateFlashcard(deps(who, 1), who.id, {
        ratingId: crypto.randomUUID(),
        itemId: q.id as string,
        rating: 'good',
      }),
    ).toEqual({ success: false, error: 'invalid' })
    const card = await itemOf(who, { flashcard_id: l.flashcards[0]! })
    expect(
      await rateFlashcard(deps(who, 1), who.id, {
        ratingId: crypto.randomUUID(),
        itemId: card.id as string,
        rating: 'perfect' as ReviewRating,
      }),
    ).toEqual({ success: false, error: 'invalid' })
  })
})

describe('one write per rating (E09-REQ-7)', () => {
  async function cards(n: number) {
    const who = await newCaller()
    const l = await lesson(1, n)
    await finish(who, l)
    const ids = await Promise.all(l.flashcards.map(async (f) => (await itemOf(who, { flashcard_id: f })).id as string))
    return { who, ids }
  }
  const rate = (who: Caller, itemId: string, days = 1, ratingId = crypto.randomUUID()) =>
    rateFlashcard(deps(who, days), who.id, { ratingId, itemId, rating: 'good' })

  it('stores one row and returns the stored result when the same id arrives twice, even at once', async () => {
    const { who, ids } = await cards(2)
    const ratingId = crypto.randomUUID()
    const [a, b] = await Promise.all([rate(who, ids[0]!, 1, ratingId), rate(who, ids[0]!, 1, ratingId)])
    const again = await rate(who, ids[0]!, 1, ratingId)
    expect(a.success && b.success && again.success).toBe(true)
    expect(a).toEqual(b)
    expect(again).toEqual(a)
    expect((await ratings(who)).filter((r) => r.id === ratingId)).toHaveLength(1)
  })

  it('refuses an item of another member and stores nothing', async () => {
    const { ids } = await cards(1)
    const stranger = await newCaller()
    expect(await rate(stranger, ids[0]!)).toEqual({ success: false, error: 'not_found' })
    expect(await ratings(stranger)).toEqual([])
  })

  it('refuses a rating id that another member already used', async () => {
    const [a, b] = [await cards(1), await cards(1)]
    const ratingId = crypto.randomUUID()
    expect((await rate(a.who, a.ids[0]!, 1, ratingId)).success).toBe(true)
    expect(await rate(b.who, b.ids[0]!, 1, ratingId)).toEqual({ success: false, error: 'conflict' })
  })

  it('refuses a fourth distinct item on one day and takes the day after', async () => {
    const { who, ids } = await cards(4)
    for (const id of ids.slice(0, 3)) expect((await rate(who, id)).success).toBe(true)
    expect(await rate(who, ids[3]!)).toEqual({ success: false, error: 'conflict' })
    expect((await ratings(who)).length).toBe(3)
    expect((await rate(who, ids[3]!, 2)).success).toBe(true)
  })

  it('refuses an item that is not due, such as one due next week', async () => {
    const { who, ids } = await cards(2)
    expect(await rate(who, ids[0]!, 0)).toEqual({ success: false, error: 'conflict' })
    expect((await rate(who, ids[0]!, 1)).success).toBe(true)
    expect(await rate(who, ids[0]!, 1)).toEqual({ success: false, error: 'conflict' })
    await service
      .from('review_items')
      .update({ due_at: new Date(T0.getTime() + 7 * DAY).toISOString() })
      .eq('id', ids[1]!)
    expect(await rate(who, ids[1]!, 3)).toEqual({ success: false, error: 'conflict' })
  })

  it('refuses an item of a lesson that is deleted', async () => {
    const who = await newCaller()
    const l = await lesson(1, 1)
    await finish(who, l)
    const card = await itemOf(who, { flashcard_id: l.flashcards[0]! })
    await service.from('lessons').update({ is_deleted: true }).eq('id', l.lessonId)
    expect((await rate(who, card.id as string)).success).toBe(false)
  })

  it('refuses a suspended member', async () => {
    const who = await newCaller()
    const l = await lesson(1, 1)
    await finish(who, l)
    const card = await itemOf(who, { flashcard_id: l.flashcards[0]! })
    await service.from('members').update({ status: 'suspended' }).eq('id', who.id)
    expect(await rate(who, card.id as string)).toEqual({ success: false, error: 'forbidden' })
  })
})

describe('the schedule (E09-REQ-2)', () => {
  it('rebuilds every stored state from the stored ratings', async () => {
    const who = await newCaller()
    const l = await lesson(2, 1)
    await finish(who, l)
    const all = await items(who, l)
    // Rate each item on a few days, each on the day it is due again.
    const plan: ReviewRating[] = ['good', 'easy', 'hard', 'again']
    for (const [n, item] of all.entries()) {
      let day = 1
      for (const rating of [plan[n]!, 'good', 'good'] as ReviewRating[]) {
        const current = (
          await service
            .from('review_items')
            .select('due_at')
            .eq('id', item.id as string)
            .single()
        ).data!
        day = Math.max(day, Math.ceil((new Date(current.due_at as string).getTime() - T0.getTime()) / DAY))
        const r = item.flashcard_id
          ? await rateFlashcard(deps(who, day), who.id, {
              ratingId: crypto.randomUUID(),
              itemId: item.id as string,
              rating,
            })
          : await rateQuestion(who, l, item.question_id as string, item.id as string, rating, day)
        expect(r.success).toBe(true)
      }
    }
    const rows = await ratings(who)
    expect(rows.length).toBe(all.length * 3)
    for (const item of await items(who, l)) {
      let state: unknown = {}
      let dueAt = new Date(0)
      for (const r of rows.filter((x) => x.review_item_id === item.id)) {
        const next = await scheduleReview({
          itemId: item.id as string,
          state,
          rating: r.rating as ReviewRating,
          now: new Date(r.created_at as string),
          timeZone: 'UTC',
        })
        state = next.schedule
        dueAt = next.dueAt
      }
      expect(item.schedule).toEqual(state)
      expect(new Date(item.due_at as string)).toEqual(dueAt)
    }
  })

  async function rateQuestion(
    who: Caller,
    l: Lesson,
    questionId: string,
    itemId: string,
    rating: ReviewRating,
    day: number,
  ) {
    const q = l.questions.find((x) => x.id === questionId)!
    const attemptId = crypto.randomUUID()
    if (rating === 'again')
      return answerReviewQuestion(deps(who, day), who.id, { itemId, attemptId, choiceId: q.wrong })
    await answerReviewQuestion(deps(who, day), who.id, { itemId, attemptId, choiceId: q.right })
    return rateReviewAnswer(deps(who, day), who.id, { ratingId: crypto.randomUUID(), attemptId, rating })
  }
})

describe('the learning day (E09-REQ-8)', () => {
  it('counts a day whose only action is one flashcard rating', async () => {
    const who = await newCaller()
    const l = await lesson(1, 1)
    await finish(who, l)
    const card = await itemOf(who, { flashcard_id: l.flashcards[0]! })
    await rateFlashcard(deps(who, 4), who.id, {
      ratingId: crypto.randomUUID(),
      itemId: card.id as string,
      rating: 'good',
    })
    const facts = await readOceanFacts({ member: who.client, service }, who.id)
    if (!facts.success) throw new Error(facts.error)
    const now = clockAt(4).now().toISOString()
    const ocean = deriveOcean({ ...facts.data, timeZone: 'UTC', now })
    expect(ocean.lastDay).toBe(Math.floor(clockAt(4).now().getTime() / DAY))
    expect(ocean.streak).toBe(1)
    expect(facts.data.ratings).toHaveLength(1)
  })
})

describe('the review star (E09)', () => {
  // A member with `n` items due on day 1: one question and `n - 1` flashcards.
  async function due(n: number) {
    const who = await newCaller()
    const l = await lesson(1, n - 1)
    await finish(who, l)
    const question = (await itemOf(who, { question_id: l.questions[0]!.id })).id as string
    const cards = await Promise.all(
      l.flashcards.map(async (f) => (await itemOf(who, { flashcard_id: f })).id as string),
    )
    return { who, l, question, cards }
  }
  const rateCard = (who: Caller, itemId: string, ratingId = crypto.randomUUID()) =>
    rateFlashcard(deps(who, 1), who.id, { ratingId, itemId, rating: 'good' })
  const wrong = (who: Caller, l: Lesson, itemId: string, attemptId: string) =>
    answerReviewQuestion(deps(who, 1), who.id, { itemId, attemptId, choiceId: l.questions[0]!.wrong })
  const flagOf = async (id: string) =>
    (await service.from('review_ratings').select('ends_review').eq('id', id).single()).data!.ends_review
  const flagged = async (who: Caller) =>
    (await service.from('review_ratings').select('id').eq('member_id', who.id).eq('ends_review', true)).data ?? []
  const star = (r: { success: boolean; data?: { starEarned: boolean } }) => (r.success ? r.data!.starEarned : null)

  it('flags the third of three due items only', async () => {
    const { who, l, question, cards } = await due(3)
    const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
    expect(star(await rateCard(who, cards[0]!, ids[0]))).toBe(false)
    expect(star(await rateCard(who, cards[1]!, ids[1]))).toBe(false)
    expect(await wrong(who, l, question, ids[2]!)).toMatchObject({
      success: true,
      data: { rating: 'again', starEarned: true },
    })
    expect([await flagOf(ids[0]!), await flagOf(ids[1]!), await flagOf(ids[2]!)]).toEqual([false, false, true])
  })

  it('flags the only due item', async () => {
    const { who, l, question } = await due(1)
    const id = crypto.randomUUID()
    expect(await wrong(who, l, question, id)).toMatchObject({ success: true, data: { starEarned: true } })
    expect(await flagOf(id)).toBe(true)
  })

  it('flags the third rating of five due items, because the day’s offer is spent', async () => {
    const { who, cards } = await due(5)
    const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
    for (const [i, id] of ids.entries()) expect(star(await rateCard(who, cards[i]!, id))).toBe(i === 2)
    expect([await flagOf(ids[0]!), await flagOf(ids[1]!), await flagOf(ids[2]!)]).toEqual([false, false, true])
    expect(await session(who, 1)).toEqual([])
  })

  it('does not flag while a correct answer waits for its rating, and flags the rating that follows', async () => {
    const { who, l, question, cards } = await due(2)
    const attemptId = crypto.randomUUID()
    const answered = await answerReviewQuestion(deps(who, 1), who.id, {
      itemId: question,
      attemptId,
      choiceId: l.questions[0]!.right,
    })
    expect(answered).toMatchObject({ success: true, data: { isCorrect: true, starEarned: false } })
    const cardRating = crypto.randomUUID()
    expect(star(await rateCard(who, cards[0]!, cardRating))).toBe(false)
    expect(await flagged(who)).toEqual([])

    const ratingId = crypto.randomUUID()
    expect(await rateReviewAnswer(deps(who, 1), who.id, { ratingId, attemptId, rating: 'good' })).toMatchObject({
      success: true,
      data: { starEarned: true },
    })
    expect(await flagOf(ratingId)).toBe(true)
  })

  it('returns the stored result when the last rating is sent again, with one flag stored', async () => {
    const { who, l, question, cards } = await due(2)
    expect(star(await rateCard(who, cards[0]!))).toBe(false)
    const attemptId = crypto.randomUUID()
    await answerReviewQuestion(deps(who, 1), who.id, { itemId: question, attemptId, choiceId: l.questions[0]!.right })
    const ratingId = crypto.randomUUID()
    const a = await rateReviewAnswer(deps(who, 1), who.id, { ratingId, attemptId, rating: 'good' })
    const b = await rateReviewAnswer(deps(who, 1), who.id, { ratingId, attemptId, rating: 'good' })
    expect(a).toMatchObject({ success: true, data: { starEarned: true } })
    expect(b).toEqual(a)
    expect(await flagged(who)).toEqual([{ id: ratingId }])
  })

  it('counts one review star in the derivation, even with a second flagged rating the same day', async () => {
    const { who, l, question, cards } = await due(2)
    await rateCard(who, cards[0]!)
    expect(await wrong(who, l, question, crypto.randomUUID())).toMatchObject({ data: { starEarned: true } })
    // A lesson finished later makes a new item due the same day, and its rating ends the review again.
    const other = await lesson(1)
    await finish(who, other, 0)
    const extra = (await itemOf(who, { question_id: other.questions[0]!.id })).id as string
    const second = await answerReviewQuestion(deps(who, 1), who.id, {
      itemId: extra,
      attemptId: crypto.randomUUID(),
      choiceId: other.questions[0]!.wrong,
    })
    expect(second).toMatchObject({ success: true, data: { starEarned: false } })
    expect(await flagged(who)).toHaveLength(2)
    const facts = await readOceanFacts({ member: who.client, service }, who.id)
    if (!facts.success) throw new Error(facts.error)
    expect(deriveOcean({ ...facts.data, timeZone: 'UTC', now: clockAt(1).now().toISOString() }).stars.review).toBe(1)
  })
})
