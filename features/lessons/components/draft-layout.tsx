'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import type { MayStatus, ThreadItem } from '@/features/companion/chat-state'
import { DraftChat } from '@/features/lessons/components/draft-chat'
import type { DraftActions } from '@/features/lessons/components/draft-editor'
import { DraftPanel, type PanelStart } from '@/features/lessons/components/draft-panel'
import type { DraftView } from '@/features/lessons/services/draft-view'

export type DraftTab = 'chat' | 'draft'

// The conversation and the draft (E11-REQ-26): side by side from 761 px, and one at a time below it, with a switch. While Mây writes, the draft is read-only.
export function DraftLayout({
  header,
  draft,
  items,
  status,
  actions,
  start,
  initialTab = 'chat',
  previewHref,
  backHref = '/profile',
  onSend,
  onStop,
  onRetry,
}: {
  header?: React.ReactNode
  draft: DraftView
  previewHref?: string
  backHref?: string
  items: ThreadItem[]
  status: MayStatus
  actions: DraftActions
  start?: PanelStart
  initialTab?: DraftTab
  onSend: (text: string) => void
  onStop?: () => void
  onRetry?: () => void
}) {
  const t = useTranslations('draft')
  const [tab, setTab] = useState<DraftTab>(initialTab)
  const tabs: DraftTab[] = ['chat', 'draft']
  const label = { chat: t('chat'), draft: t('lesson') }
  const panel = 'min-h-0 flex-col wide:flex'
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {header}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-bold">{t('share')}</h1>
        <a href={backHref} className="inline-flex min-h-11 items-center text-sm font-bold text-primary">
          {t('back')}
        </a>
      </div>
      <div role="group" aria-label={t('view')} className="grid grid-cols-2 gap-1 rounded-full bg-tile p-1 wide:hidden">
        {tabs.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
            className={`min-h-11 rounded-full text-sm font-bold ${tab === k ? 'bg-surface text-primary shadow-sm' : 'text-muted'}`}
          >
            {label[k]}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 wide:h-[calc(100dvh-13rem)] wide:flex-none wide:grid-cols-2 wide:gap-8">
        <section
          aria-label={t('chat')}
          className={`${panel} ${tab === 'chat' ? 'flex' : 'hidden'} h-[calc(100dvh-13rem)] wide:h-auto`}
        >
          <DraftChat
            items={items}
            status={status}
            live={items.at(-1)?.id === 'streaming'}
            onSend={onSend}
            onStop={onStop}
            onRetry={onRetry}
          />
        </section>
        <section
          aria-label={t('lesson')}
          className={`${panel} ${tab === 'draft' ? 'flex' : 'hidden'} overflow-y-auto pb-4 wide:overflow-y-auto`}
        >
          <DraftPanel
            previewHref={previewHref}
            draft={draft}
            locked={status === 'replying'}
            actions={actions}
            start={start}
          />
        </section>
      </div>
    </div>
  )
}
