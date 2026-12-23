'use client'

import { useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import type { MyLesson } from '@/features/lessons/services/member-lessons'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Dialog, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import type { Result } from '@/server/result'

// The profile section where a member finds the lessons they wrote. A draft goes after one confirmation; a failed
// delete puts it back with one notice. A lesson that has left draft has no delete here.
export function MyLessons({
  initial,
  remove,
  failed = false,
  confirming = null,
  share,
  openHref,
}: {
  initial: MyLesson[]
  remove: (id: string) => Promise<Result<null>>
  failed?: boolean
  // The lesson whose confirmation shows first. For a mock.
  confirming?: string | null
  // "Share what you know". Absent when no model is configured.
  share?: React.ReactNode
  // Where a draft opens, with `{id}` for the lesson: its conversation with Mây. Absent when no model is configured.
  openHref?: string
}) {
  const t = useTranslations('myLessons')
  const redirectOnLoss = useAccessRedirect()
  const ids = useId()
  const [lessons, setLessons] = useState(initial)
  const [error, setError] = useState(failed)
  const [confirm, setConfirm] = useState<string | null>(confirming)
  const heading = useRef<HTMLHeadingElement>(null)

  async function drop(id: string) {
    const before = lessons
    setConfirm(null)
    setError(false)
    setLessons(lessons.filter((l) => l.id !== id))
    const result = await remove(id)
    // A lesson already gone is gone.
    if (result.success || result.error === 'not_found') return heading.current?.focus()
    setLessons(before)
    if (!redirectOnLoss(result.error)) setError(true)
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="mt-8">
      <h2 ref={heading} id={`${ids}-title`} tabIndex={-1} className="text-lg font-bold outline-none">
        {t('title')}
      </h2>
      {share && <div className="mt-1">{share}</div>}
      {error && (
        <div className="mt-3">
          <StateNotice tone="error" alert>
            {t('error')}
          </StateNotice>
        </div>
      )}
      {lessons.length === 0 ? (
        <p className="mt-3 text-base">{t('empty')}</p>
      ) : (
        <ul className="mt-2">
          {lessons.map((l) => {
            const name = `${ids}-${l.id}`
            return (
              <li key={l.id} className="flex items-start justify-between gap-3 border-t border-line py-3">
                <div className="min-w-0 flex-1">
                  <p id={name} className={`text-base break-words ${l.title ? 'font-bold' : 'text-muted'}`}>
                    {l.state === 'draft' && openHref ? (
                      <a href={openHref.replace('{id}', l.id)} className="underline decoration-line underline-offset-4">
                        {l.title || t('untitled')}
                      </a>
                    ) : (
                      l.title || t('untitled')
                    )}
                  </p>
                  <p className="text-sm text-muted">{t(l.state)}</p>
                </div>
                {l.state === 'draft' && (
                  <QuietAction onClick={() => setConfirm(l.id)} describedBy={name}>
                    {t('delete')}
                  </QuietAction>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent className="bg-surface p-5">
          <DialogTitle className="text-lg font-bold">{t('confirmTitle')}</DialogTitle>
          <p className="mt-2 text-base">{t('confirmBody')}</p>
          <div className="mt-4 flex flex-col gap-1">
            <PrimaryAction onClick={() => confirm && void drop(confirm)}>{t('delete')}</PrimaryAction>
            <QuietAction onClick={() => setConfirm(null)}>{t('keep')}</QuietAction>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
