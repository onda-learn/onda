'use server'

import { requireSession } from '@/features/access/services/current-member'
import { isModelConfigured } from '@/server/agents/gateway'
import { ok, type Result } from '@/server/result'

// Tells a screen whether Mây can answer. With no model configured, the lesson works as before.
export async function getModelStatusAction(): Promise<Result<{ configured: boolean }>> {
  const session = await requireSession()
  if (!session.success) return session
  return ok({ configured: isModelConfigured() })
}
