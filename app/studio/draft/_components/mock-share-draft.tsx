'use client'

import { ShareDraft } from '@/features/lessons/components/share-draft'
import { ok } from '@/server/result'

// The studio runs no action: a share always succeeds.
export const MockShareDraft = () => (
  <ShareDraft lessonId="00000000-0000-4000-8000-000000000001" share={async () => ok({ outcome: 'shared' as const })} doneHref="/studio/profile?state=lessons" />
)
