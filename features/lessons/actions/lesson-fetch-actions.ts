'use server'

import { requireSession } from '@/features/access/services/current-member'
import { serverImageReads } from '@/features/lessons/services/draft-image-reads'
import { getDraftView, type DraftView } from '@/features/lessons/services/draft-view'
import type { Result } from '@/server/result'

// The draft screen reads it again when a run ends. The member id comes from the session only.
export async function getDraftAction(lessonId: string): Promise<Result<DraftView>> {
  const session = await requireSession()
  if (!session.success) return session
  return getDraftView(session.data.client, session.data.memberId, lessonId, serverImageReads)
}
