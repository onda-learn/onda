'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { visitCountSchema } from '@/features/learning/visit-count'
import { complete, score } from '@/server/privileged/learning-records-server'
import { videoUrlOfActivity } from '@/server/privileged/lesson-videos-server'
import { fail, type Result } from '@/server/result'

const scoreSchema = z.strictObject({
  attemptId: z.uuid(),
  questionId: z.uuid(),
  choiceId: z.uuid(),
  visitCount: visitCountSchema.optional(),
})
const completeSchema = z.strictObject({ activityId: z.uuid(), visitCount: visitCountSchema.optional() })

// The browser sends one attempt id per submission (ADR-0011 decision 11). The member id comes from the session only.
export async function checkAnswerAction(
  input: z.input<typeof scoreSchema>,
): Promise<Result<{ isCorrect: boolean; explanation: string; progressSaved: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = scoreSchema.safeParse(input)
  if (!parsed.success) return fail('invalid')
  return score(session.data.client, session.data.memberId, parsed.data)
}

// A video ended, or a quiz save is retried.
export async function completeActivityAction(
  activityId: string,
  visitCount?: number,
): Promise<Result<{ saved: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = completeSchema.safeParse({ activityId, visitCount })
  if (!parsed.success) return fail('invalid')
  return complete(session.data.client, session.data.memberId, parsed.data.activityId, parsed.data.visitCount)
}

// A new signed link for an uploaded video, after playback failed because the old one ran out (ADR-0013 decision 9).
export async function renewVideoUrlAction(activityId: string): Promise<Result<{ url: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z.uuid().safeParse(activityId)
  if (!parsed.success) return fail('invalid')
  const signed = await videoUrlOfActivity(session.data.client, session.data.memberId, parsed.data)
  return signed.success ? { success: true, data: { url: signed.data } } : signed
}
