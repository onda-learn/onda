import type { SupabaseClient } from '@supabase/supabase-js'
import type { LoadedConversation } from '@/features/companion/conversation'
import { declinedTexts, type DeclinedTexts } from '@/features/companion/services/declined-texts'
import { getHomeConversation } from '@/features/companion/services/lesson-conversation'
import { isModelConfigured } from '@/server/agents/gateway'
import { organizationTimeZone } from '@/server/settings/time-zone'
import type { Database } from '@/server/supabase/database.types'

// The conversation outside lessons, to show wherever a screen opens it (home, My Ocean, the review, the profile), or null where
// the screen stays as it was: no model is configured, or the conversation cannot be read.
// `timeZone` is the organization's, for the day lines.
export type HomeConversation = LoadedConversation & { declined: DeclinedTexts; timeZone: string }

export async function mayForHome(client: SupabaseClient<Database>, memberId: string): Promise<HomeConversation | null> {
  if (!isModelConfigured()) return null
  const read = await getHomeConversation(client, memberId)
  return read.success ? { ...read.data, declined: declinedTexts(), timeZone: organizationTimeZone() } : null
}
