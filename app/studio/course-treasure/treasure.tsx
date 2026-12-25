'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/features/shared/components/ui/button'
import { QuietAction } from '@/features/shared/components/actions'
import type { StateOf } from '../screens'
import { Chest } from './chest'
import styles from './treasure.module.css'

type Phase = StateOf<'course-treasure'>
export function Treasure({
  initial,
  title,
  count,
  children,
}: {
  initial: Phase
  title: string
  count: number
  children: React.ReactNode
}) {
  const t = useTranslations('courseTreasure')
  const map = useTranslations('courseMap')
  const [phase, setPhase] = useState<Phase>(initial)
  const opening = phase === 'opening'
  const saved = phase === 'saved'
  const open = saved || phase === 'revealed'
  const failed = phase === 'error'
  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(
      () => setPhase('revealed'),
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1050,
    )
    return () => window.clearTimeout(timer)
  }, [opening])
  function advance() {
    if (opening) return
    if (saved) setPhase('opening')
    else if (open) setPhase('saved')
    else setPhase('opening')
  }
  return (
    <section className="my-auto flex flex-col gap-4 pb-4 text-center">
      <div>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-sm font-bold text-success-ink">
          <span aria-hidden>✓</span>
          {map('progress', { done: count, total: count })}
        </p>
        <h1 className="mt-3 text-2xl font-extrabold">{map('completeTitle')}</h1>
        <p className="mt-1 font-semibold text-muted">{initial === 'long' ? t('long') : title}</p>
      </div>
      <div className={styles.scene} data-phase={phase}>
        {children}
        <div aria-hidden="true">
          <Chest open={open} />
        </div>
        {!open && !opening && (
          <label className="absolute inset-0 cursor-pointer" htmlFor="chest-action" aria-hidden="true" />
        )}
      </div>
      <div role="status" aria-atomic="true" className="flex min-h-14 flex-col justify-center">
        {open ? (
          <>
            <p className="text-sm font-semibold text-muted">{saved ? t('saved') : t('found')}</p>
            <h2 className="text-xl font-extrabold">{t('name')}</h2>
          </>
        ) : (
          <p className={failed ? 'rounded-md bg-retry p-2 text-retry-ink' : 'font-semibold text-muted'}>
            {failed ? t('error') : opening ? t('opening') : t('invite')}
          </p>
        )}
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col gap-2">
        <Button id="chest-action" type="button" onClick={advance} aria-disabled={opening}>
          {saved ? t('replay') : opening ? t('opening') : failed ? t('retry') : open ? t('keep') : t('open')}
        </Button>
        <QuietAction href="/studio/course-quiz">{map('quiz')}</QuietAction>
      </div>
    </section>
  )
}
