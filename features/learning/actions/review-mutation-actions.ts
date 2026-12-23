'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { answerQuestion, rateAnswer, rateCard } from '@/server/privileged/review-records-server'
import { fail } from '@/server/result'

const answerSchema = z.strictObject({ itemId: z.uuid(), attemptId: z.uuid(), choiceId: z.uuid() })
const answerRatingSchema = z.strictObject({
  ratingId: z.uuid(),
  attemptId: z.uuid(),
  rating: z.enum(['hard', 'good', 'easy']),
})
const cardRatingSchema = z.strictObject({
  ratingId: z.uuid(),
  itemId: z.uuid(),
  rating: z.enum(['again', 'hard', 'good', 'easy']),
})

// The browser sends the ids, so a retry after a lost connection stores nothing twice. The member id comes from the session only.
export async function answerReviewAction(input: z.input<typeof answerSchema>) {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = answerSchema.safeParse(input)
  return parsed.success ? answerQuestion(session.data.client, session.data.memberId, parsed.data) : fail('invalid')
}

export async function rateReviewAnswerAction(input: z.input<typeof answerRatingSchema>) {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = answerRatingSchema.safeParse(input)
  return parsed.success ? rateAnswer(session.data.client, session.data.memberId, parsed.data) : fail('invalid')
}

export async function rateReviewCardAction(input: z.input<typeof cardRatingSchema>) {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = cardRatingSchema.safeParse(input)
  return parsed.success ? rateCard(session.data.client, session.data.memberId, parsed.data) : fail('invalid')
}
