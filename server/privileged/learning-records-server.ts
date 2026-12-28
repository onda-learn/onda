import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  completeActivity,
  explainEarlierAnswer,
  scoreAnswer,
  type ScoreInput,
} from '@/server/privileged/learning-records'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client for the app. Tests call learning-records.ts with their own clients.
type Member = SupabaseClient<Database>
const deps = (member: Member) => ({ member, service: createServiceClient() })

export const score = (member: Member, memberId: string, input: ScoreInput) => scoreAnswer(deps(member), memberId, input)
export const complete = (member: Member, memberId: string, activityId: string, visitCount?: number) =>
  completeActivity(deps(member), memberId, { activityId, visitCount })
export const explainEarlier = (member: Member, memberId: string, questionId: string) =>
  explainEarlierAnswer(deps(member), memberId, { questionId })
