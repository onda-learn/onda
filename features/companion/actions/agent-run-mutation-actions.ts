'use server'

import { requireSession } from '@/features/access/services/current-member'
import { startRun, stopRun, type StartRunInput } from '@/server/agents/start-run'
import type { Result } from '@/server/result'

// The member id comes from the session only. Input is validated in startRun.
export async function startAgentRunAction(input: StartRunInput): Promise<Result<{ runId: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  return startRun(session.data.client, input)
}

export async function stopAgentRunAction(runId: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  return stopRun(session.data.client, runId)
}
