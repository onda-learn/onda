'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { complete, score } from '@/server/privileged/learning-records-server'
import { fail, type Result } from '@/server/result'

const scoreSchema = z.strictObject({ attemptId: z.uuid(), questionId: z.uuid(), choiceId: z.uuid() })

// The browser sends one attempt id per submission (ADR-0011 decision 11). The member id comes from the session only.
export async function checkAnswerAction(input: z.input<typeof scoreSchema>): Promise<Result<{ isCorrect: boolean; explanation: string; progressSaved: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = scoreSchema.safeParse(input)
  if (!parsed.success) return fail('invalid')
  return score(session.data.client, session.data.memberId, parsed.data)
}

// A video ended, or a quiz save is retried.
export async function completeActivityAction(activityId: string): Promise<Result<{ saved: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z.uuid().safeParse(activityId)
  if (!parsed.success) return fail('invalid')
  return complete(session.data.client, session.data.memberId, parsed.data)
}
