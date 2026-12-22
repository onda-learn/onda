'use server'

import { requireSession } from '@/features/access/services/current-member'
import { startFirstMeeting, startOpener, startRun, stopRun, type StartRunInput } from '@/server/agents/start-run'
import { organizationTimeZone } from '@/server/settings/time-zone'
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

// The learner opened the conversation outside lessons. The database decides whether Mây speaks first: one line a day, only
// when the last message is from an earlier day. Null means nothing is due.
export async function openMayAction(): Promise<Result<{ runId: string } | null>> {
  const session = await requireSession()
  if (!session.success) return session
  return startOpener(session.data.client, organizationTimeZone())
}

// The learner reached the home page and has no conversation with Mây yet. The database decides whether this is the first
// meeting, once: the greeting's run starts only for a new learner, and never again after it. Null means it is not due.
export async function meetMayAction(): Promise<Result<{ runId: string } | null>> {
  const session = await requireSession()
  if (!session.success) return session
  return startFirstMeeting(session.data.client)
}
