'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { removeAllMayMemory, removeMayMemory } from '@/features/companion/services/may-memory'
import { fail, type Result } from '@/server/result'

const target = z.object({ kind: z.enum(['memory', 'journal']), id: z.uuid() })

// The member id comes from the session only, so a learner can remove their own rows and no one else's.
export async function removeMayMemoryAction(input: { kind: 'memory' | 'journal'; id: string }): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = target.safeParse(input)
  if (!parsed.success) return fail('invalid')
  return removeMayMemory(session.data.client, session.data.memberId, parsed.data)
}

export async function removeAllMayMemoryAction(): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  return removeAllMayMemory(session.data.client, session.data.memberId)
}
