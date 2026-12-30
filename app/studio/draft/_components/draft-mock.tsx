'use client'

import type { ComponentProps } from 'react'
import { MockShareDraft } from './mock-share-draft'
import { isBlankDraft } from '@/features/lessons/draft-form'
import { DraftLayout } from '@/features/lessons/components/draft-layout'

// The studio runs no model and no action: sending does nothing, and a save succeeds at once.
const actions = {
  save: async () => ({ success: true as const, data: { version: 99 } }),
  reload: async () => {},
  saveReferences: async () => ({ success: true as const }),
  readFile: async () => ({ success: true as const, data: { text: 'Say what you saw, then ask.' } }),
  uploadImage: async () => ({ success: true as const, data: { fileId: crypto.randomUUID() } }),
}

export function DraftMock(
  props: Omit<ComponentProps<typeof DraftLayout>, 'actions' | 'onSend' | 'onStop' | 'onRetry'>,
) {
  return (
    <DraftLayout
      {...props}
      header={
        <MockShareDraft unmet={props.draft.unmet} hint={!isBlankDraft(props.draft)} update={!!props.draft.updates} />
      }
      actions={actions}
      previewHref="/studio/slides?state=preview"
      backHref="/studio/profile?state=lessons"
      onSend={() => {}}
      onStop={() => {}}
      onRetry={() => {}}
    />
  )
}
