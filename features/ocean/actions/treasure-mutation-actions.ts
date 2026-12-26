'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { openTreasure } from '@/features/ocean/services/treasure-reads'
import { fail } from '@/server/result'

export async function openTreasureAction(id: string) {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return fail('invalid')
  return openTreasure(session.data.client, parsed.data)
}
