'use client'

import { ShareDraft } from '@/features/lessons/components/share-draft'
import type { PublicationRule } from '@/server/lessons/validate-lesson-for-publication'
import { ok } from '@/server/result'

// The studio runs no action: a share always succeeds.
export const MockShareDraft = ({ unmet }: { unmet: PublicationRule[] }) => (
  <ShareDraft unmet={unmet} lessonId="00000000-0000-4000-8000-000000000001" share={async () => ok({ outcome: 'shared' as const })} doneHref="/studio/profile?state=lessons" />
)
