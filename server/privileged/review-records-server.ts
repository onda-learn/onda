import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  answerReviewQuestion,
  rateFlashcard,
  rateReviewAnswer,
  readReviewSession,
  type ReviewDeps,
} from '@/server/privileged/review-records'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client and the system clock for the app. Tests call review-records.ts with their own.
type Member = SupabaseClient<Database>
const deps = (member: Member): ReviewDeps => ({ member, service: createServiceClient() })

export const reviewSession = (member: Member, memberId: string) => readReviewSession(deps(member), memberId)
export const answerQuestion = (member: Member, memberId: string, input: Parameters<typeof answerReviewQuestion>[2]) =>
  answerReviewQuestion(deps(member), memberId, input)
export const rateAnswer = (member: Member, memberId: string, input: Parameters<typeof rateReviewAnswer>[2]) =>
  rateReviewAnswer(deps(member), memberId, input)
export const rateCard = (member: Member, memberId: string, input: Parameters<typeof rateFlashcard>[2]) =>
  rateFlashcard(deps(member), memberId, input)
