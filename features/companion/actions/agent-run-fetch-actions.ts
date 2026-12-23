'use server'

import { requireSession } from '@/features/access/services/current-member'
import { getOlderHomeMessages } from '@/features/companion/services/lesson-conversation'
import type { StoredMessage } from '@/features/companion/conversation'
import { isModelConfigured } from '@/server/agents/gateway'
import { ok, type Result } from '@/server/result'

// Tells a screen whether Mây can answer. With no model configured, the lesson works as before.
export async function getModelStatusAction(): Promise<Result<{ configured: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  return ok({ configured: isModelConfigured() })
}

// The page of messages before the oldest one the screen holds, in the conversation outside lessons.
export async function loadOlderMessagesAction(
  beforeSeq: number,
): Promise<Result<{ messages: StoredMessage[]; hasMore: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  return getOlderHomeMessages(session.data.client, session.data.memberId, beforeSeq)
}
