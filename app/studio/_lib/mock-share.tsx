'use client'

import { ShareLesson } from '@/features/lessons/components/share-lesson'
import { ok } from '@/server/result'

// The studio makes no draft: the control opens the empty draft screen.
export const MockShare = ({ failed = false }: { failed?: boolean }) => (
  <ShareLesson create={async () => ok({ id: 'new' })} hrefOf={() => '/studio/draft?state=empty'} failed={failed} />
)
