'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { ShareDraft } from '@/features/lessons/components/share-draft'
import { useLocale } from 'next-intl'
import {
  DECLINED_KEY,
  homeItems,
  type LoadedConversation,
  type MessageContext,
} from '@/features/companion/conversation'
import type { DeclinedTexts } from '@/features/companion/services/declined-texts'
import { useMayConversation } from '@/features/companion/use-may-conversation'
import { getDraftAction } from '@/features/lessons/actions/lesson-fetch-actions'
import {
  confirmImageUploadAction,
  requestImageUploadAction,
  saveDraftAction,
} from '@/features/lessons/actions/lesson-mutation-actions'
import { readDocumentAction, saveReferencesAction } from '@/features/lessons/actions/lesson-reference-mutation-actions'
import { useSupabaseSettings } from '@/features/shared/supabase-settings'
import { isBlankDraft } from '@/features/lessons/draft-form'
import type { ReferenceInput } from '@/features/lessons/reference-form'
import { uploadImage } from '@/features/lessons/upload-image'
import { DraftLayout } from '@/features/lessons/components/draft-layout'
import type { DraftView } from '@/features/lessons/services/draft-view'
import type { DraftParts } from '@/server/lessons/save-draft'
import type { Locale } from '@/server/i18n/resolve-locale'
import { useTranslations } from 'next-intl'

// The draft screen over the member's stored conversation with Mây about it. The draft is read again each time a run ends.
export function DraftScreen({
  initial,
  conversation,
  declined,
  share,
}: {
  initial: DraftView
  conversation: LoadedConversation
  declined: DeclinedTexts
  share: ComponentProps<typeof ShareDraft>['share']
}) {
  const t = useTranslations('companion')
  const language = useLocale() as Locale
  const thread = useMayConversation(initial.id, conversation, 'author')
  const { publishableKey } = useSupabaseSettings()
  const [draft, setDraft] = useState(initial)

  // `replying` to anything else: a run has ended, and it may have saved. A failed read keeps what the screen holds.
  const reload = () =>
    getDraftAction(initial.id)
      .then((read) => {
        if (read.success) setDraft(read.data)
      })
      .catch(() => {})
  const before = useRef(thread.status)
  useEffect(() => {
    const ended = before.current === 'replying' && thread.status !== 'replying'
    before.current = thread.status
    if (ended) void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `reload` only reads `initial.id`
  }, [thread.status, initial.id])

  const items = homeItems(thread.messages, {
    declined: (topic, lang) => declined[lang as Locale]?.[topic] ?? t(DECLINED_KEY[topic]),
    earlier: true,
    live: thread.status === 'replying' ? thread.partial : undefined,
  })
  const context: MessageContext = { step: 'home', language }
  const actions = {
    save: (version: number, parts: DraftParts) => saveDraftAction(initial.id, version, parts),
    reload,
    saveReferences: (version: number, references: ReferenceInput[]) =>
      saveReferencesAction(initial.id, version, references),
    readFile: (file: File) => {
      const form = new FormData()
      form.set('file', file)
      return readDocumentAction(form)
    },
    uploadImage: (file: File) =>
      uploadImage({ request: requestImageUploadAction, confirm: confirmImageUploadAction }, file, publishableKey),
  }
  return (
    <DraftLayout
      header={
        <ShareDraft
          lessonId={draft.id}
          share={share}
          unmet={draft.unmet}
          hint={!isBlankDraft(draft)}
          update={!!draft.updates}
        />
      }
      draft={draft}
      items={items}
      actions={actions}
      status={thread.status}
      onSend={(text) => void thread.send(text, context)}
      onStop={thread.stop}
      onRetry={thread.retry}
    />
  )
}
