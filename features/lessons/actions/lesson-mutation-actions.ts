'use server'

import { getLocale } from 'next-intl/server'
import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { createDraft, deleteDraft } from '@/features/lessons/services/member-lessons'
import { fail, type Result } from '@/server/result'

// The author is the session's member: the database sets it, and the client names none.
export async function createDraftAction(): Promise<Result<{ id: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  return createDraft(session.data.client, session.data.memberId, await getLocale())
}

export async function deleteDraftAction(lessonId: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z.uuid().safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return deleteDraft(session.data.client, session.data.memberId, parsed.data)
}
