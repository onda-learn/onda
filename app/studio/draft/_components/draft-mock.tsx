'use client'

import type { ComponentProps } from 'react'
import { DraftLayout } from '@/features/lessons/components/draft-layout'

// The studio runs no model and no action: sending does nothing.
export function DraftMock(props: Omit<ComponentProps<typeof DraftLayout>, 'onSend' | 'onStop' | 'onRetry'>) {
  return <DraftLayout {...props} backHref="/studio/profile?state=lessons" onSend={() => {}} onStop={() => {}} onRetry={() => {}} />
}
