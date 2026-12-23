'use client'

import { useMemo, useEffect, useId, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import type { MayMemory as Memory, MemoryKind } from '@/features/companion/services/may-memory'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Dialog, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import type { Result } from '@/server/result'

type Target = { kind: MemoryKind; id: string }

// The profile section where a learner reads what Mây remembers and removes any of it. A row leaves the list at once;
// a failed removal puts it back with one notice. Memories and the journal are read-only: there is no edit field.
export function MayMemory({
  initial,
  remove,
  removeAll,
  failed = false,
  confirming = false,
}: {
  initial: Memory
  remove: (target: Target) => Promise<Result<null>>
  removeAll: () => Promise<Result<null>>
  failed?: boolean
  confirming?: boolean
}) {
  const t = useTranslations('mayMemory')
  const locale = useLocale()
  const redirectOnLoss = useAccessRedirect()
  const ids = useId()
  const [data, setData] = useState(initial)
  const [error, setError] = useState(failed)
  const [confirm, setConfirm] = useState(confirming)
  // The row that takes focus once a removal shows. Null sends focus to the heading.
  const focusKey = useRef<string | null | undefined>(undefined)
  const root = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const emptied = useRef(false)

  const rows: Target[] = [
    ...data.memories.map((m) => ({ kind: 'memory' as const, id: m.id })),
    ...data.journal.map((j) => ({ kind: 'journal' as const, id: j.id })),
  ]

  useEffect(() => {
    emptied.current = data.memories.length + data.journal.length === 0
    if (focusKey.current === undefined) return
    const button = focusKey.current
      ? root.current?.querySelector<HTMLElement>(`[data-remove="${focusKey.current}"] button`)
      : null
    ;(button ?? heading.current)?.focus()
    focusKey.current = undefined
  }, [data])

  async function drop(target: Target) {
    const before = data
    const at = rows.findIndex((r) => r.id === target.id)
    const next = rows[at + 1] ?? rows[at - 1]
    setError(false)
    setData({
      memories: data.memories.filter((m) => m.id !== target.id),
      journal: data.journal.filter((j) => j.id !== target.id),
    })
    focusKey.current = next?.id ?? null
    const result = await remove(target)
    // A row already gone is gone.
    if (result.success || result.error === 'not_found') return
    setData(before)
    if (!redirectOnLoss(result.error)) setError(true)
  }

  async function dropAll() {
    const before = data
    setError(false)
    setConfirm(false)
    setData({ memories: [], journal: [] })
    const result = await removeAll()
    if (result.success) return
    setData(before)
    if (!redirectOnLoss(result.error)) setError(true)
  }

  const dates = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }), [locale])
  const day = (value: string) => dates.format(new Date(value))
  const row = (target: Target, content: React.ReactNode) => {
    const text = `${ids}-${target.id}`
    return (
      <li key={target.id} className="flex items-start justify-between gap-3 border-t border-line py-3">
        <div id={text} className="min-w-0 flex-1 text-base">
          {content}
        </div>
        <span data-remove={target.id} className="contents">
          <QuietAction onClick={() => void drop(target)} describedBy={text}>
            {t('remove')}
          </QuietAction>
        </span>
      </li>
    )
  }

  return (
    <section ref={root} aria-labelledby={`${ids}-title`} className="mt-8">
      <h2 ref={heading} id={`${ids}-title`} tabIndex={-1} className="text-lg font-bold outline-none">
        {t('title')}
      </h2>
      <p className="mt-1 text-sm text-muted">{t('private')}</p>
      {error && (
        <div className="mt-3">
          <StateNotice tone="error" alert>
            {t('error')}
          </StateNotice>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="mt-3 text-base">{t('empty')}</p>
      ) : (
        <>
          {data.memories.length > 0 && (
            <>
              <h3 className="mt-4 text-base font-bold">{t('aboutYou')}</h3>
              <ul>{data.memories.map((m) => row({ kind: 'memory', id: m.id }, m.body))}</ul>
            </>
          )}
          {data.journal.length > 0 && (
            <>
              <h3 className="mt-4 text-base font-bold">{t('byDay')}</h3>
              <ul>
                {data.journal.map((j) =>
                  row(
                    { kind: 'journal', id: j.id },
                    <>
                      <p className="text-sm text-muted">{day(j.day)}</p>
                      <p className="font-bold">{j.title}</p>
                      <p>{j.body}</p>
                    </>,
                  ),
                )}
              </ul>
            </>
          )}
          <div className="mt-2 flex justify-end">
            <span data-remove-all className="contents">
              <QuietAction onClick={() => setConfirm(true)}>{t('removeAll')}</QuietAction>
            </span>
          </div>
        </>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent
          className="bg-surface p-5"
          // Opened by state, the dialog has no trigger to give focus back to: it starts on "keep" and returns to the opener by hand.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            document.querySelector<HTMLElement>('[data-keep] button')?.focus()
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            // The opener is gone once everything is removed.
            ;(emptied.current
              ? heading.current
              : root.current?.querySelector<HTMLElement>('[data-remove-all] button')
            )?.focus()
          }}
        >
          <DialogTitle className="text-lg font-bold">{t('confirmTitle')}</DialogTitle>
          <p className="mt-2 text-base">{t('confirmBody')}</p>
          <div className="mt-4 flex flex-col gap-1">
            <PrimaryAction onClick={() => void dropAll()}>{t('removeAll')}</PrimaryAction>
            <span data-keep className="contents">
              <QuietAction onClick={() => setConfirm(false)}>{t('keep')}</QuietAction>
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
