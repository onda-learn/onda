import type { SupabaseClient } from '@supabase/supabase-js'
import { buildOceanView, type OceanView } from '@/features/ocean/services/build-ocean-view'
import { deriveOcean, rewardsOfCompletion, type Completion } from '@/features/ocean/services/derive-ocean'
import { oceanFacts } from '@/server/privileged/ocean-reads-server'
import { ok, type Result } from '@/server/result'
import { organizationTimeZone } from '@/server/settings/time-zone'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

export async function getOcean(client: Client, memberId: string): Promise<Result<OceanView>> {
  const facts = await oceanFacts(client, memberId)
  if (!facts.success) return facts
  return ok(buildOceanView(facts.data, organizationTimeZone(), new Date().toISOString(), memberId))
}

// The rewards that finishing this lesson earned, derived from the member's records (E06-REQ-04.1), and the order in which
// the member finished their lessons.
export async function getCompletion(client: Client, memberId: string, lessonId: string): Promise<Result<Completion>> {
  const facts = await oceanFacts(client, memberId)
  if (!facts.success) return facts
  const input = { ...facts.data, timeZone: organizationTimeZone(), now: new Date().toISOString() }
  return ok({
    rewards: rewardsOfCompletion(input, lessonId),
    finished: deriveOcean(input).lessons.map((l) => l.lessonId),
  })
}
