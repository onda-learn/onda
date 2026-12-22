import type { SupabaseClient } from '@supabase/supabase-js'
import type { LoadedConversation } from '@/features/companion/conversation'
import { declinedTexts, type DeclinedTexts } from '@/features/companion/services/declined-texts'
import { getHomeConversation } from '@/features/companion/services/lesson-conversation'
import { isModelConfigured } from '@/server/agents/gateway'
import type { Database } from '@/server/supabase/database.types'

// The home conversation to show with Mây's greeting, or null where the greeting stays as it was: no model is configured,
// or the conversation cannot be read.
export type HomeConversation = LoadedConversation & { declined: DeclinedTexts }

export async function mayForHome(client: SupabaseClient<Database>, memberId: string): Promise<HomeConversation | null> {
  if (!isModelConfigured()) return null
  const read = await getHomeConversation(client, memberId)
  return read.success ? { ...read.data, declined: declinedTexts() } : null
}
