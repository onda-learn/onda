'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/features/shared/components/ui/button'
import { QuietAction, PrimaryAction } from '@/features/shared/components/actions'
import { Confetti } from '@/features/learning/components/confetti'
import { playCheer, readyCheer } from '@/features/learning/correct-sound'
import type { TreasureId } from '../services/treasures'
import type { Result } from '@/server/result'
import { Chest } from './chest'
import styles from './treasure.module.css'

type Phase = 'opening' | 'revealed' | 'saved' | 'error'
type Props = {
  initial: Phase
  title: string | null
  count: number | null
  children: React.ReactNode
  item: TreasureId | null
  quizHref?: string | null
  collectionHref: string
  openAction: () => Promise<Result<TreasureId>>
  replay?: React.ReactNode
  earned?: string
}
export function Treasure({
  initial,
  title,
  count,
  children,
  item,
  quizHref,
  collectionHref,
  openAction,
  replay,
  earned,
}: Props) {
  const t = useTranslations('courseTreasure')

  const map = useTranslations('courseMap')
  const [{ phase, prize }, setState] = useState({ phase: initial, prize: item })
  const opening = phase === 'opening'
  const saved = phase === 'saved'
  const open = saved || phase === 'revealed'
  const failed = phase === 'error'
  useEffect(() => {
    if (!opening || !prize) return
    // The cheer starts as the lid moves, and only once the server has confirmed the prize.
    void playCheer()
    const timer = window.setTimeout(
      () => setState({ phase: 'revealed', prize }),
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1050,
    )
    return () => window.clearTimeout(timer)
  }, [opening, prize])
  async function openChest() {
    try {
      const result = await openAction()
      if (result.success) {
        setState({ phase: 'opening', prize: result.data })
        return
      }
    } catch {
      /* A lost response is safe to retry. */
    }
    setState({ phase: 'error', prize: null })
  }
  // The chest opens as its page loads: the tap on the link that led here was the only one.
  const asked = useRef(false)
  const openOnLoad = useEffectEvent(() => {
    if (initial !== 'opening' || item || asked.current) return
    asked.current = true
    void openChest()
  })
  useEffect(() => openOnLoad(), [])
  function retry() {
    // A phone allows sound only if readied inside the tap.
    readyCheer()
    if (opening) return
    setState({ phase: 'opening', prize: null })
    void openChest()
  }
  return (
    <section className="my-auto flex flex-col gap-4 pb-4 text-center">
      <Cheer phase={phase} prize={prize} />
      <div>
        {count !== null && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-sm font-bold text-success-ink">
            <span aria-hidden>✓</span>
            {map('progress', { done: count, total: count })}
          </p>
        )}
        <h1 className="mt-3 text-2xl font-extrabold">{count === null ? t('title') : map('completeTitle')}</h1>
        <p className="mt-1 font-semibold text-muted">{title}</p>
      </div>
      <div className={styles.scene} data-phase={opening && !prize ? 'waiting' : phase}>
        {children}
        <div aria-hidden="true">
          <Chest item={open ? prize : null} />
        </div>
        {failed && (
          <label htmlFor="chest-action" aria-hidden="true" className="absolute inset-0 cursor-pointer">
            <span className="sr-only">{t('retry')}</span>
          </label>
        )}
      </div>
      <ChestStatus phase={phase} prize={prize} earned={earned} />
      <div className="mx-auto flex w-full max-w-md flex-col gap-2">
        {open ? (
          <PrimaryAction href={collectionHref}>{t('view')}</PrimaryAction>
        ) : (
          <Button id="chest-action" type="button" onClick={retry} aria-disabled={opening}>
            {opening ? t('opening') : t('retry')}
          </Button>
        )}
        {open && replay}
        {quizHref && <QuietAction href={quizHref}>{map('quiz')}</QuietAction>}
      </div>
    </section>
  )
}

// One element through both phases, so the confetti falls once.
function Cheer({ phase, prize }: { phase: Phase; prize: TreasureId | null }) {
  return prize && (phase === 'opening' || phase === 'revealed') ? <Confetti /> : null
}

function ChestStatus({ phase, prize, earned }: { phase: Phase; prize: TreasureId | null; earned?: string }) {
  const t = useTranslations('courseTreasure')
  const names = useTranslations('treasureNames')
  const saved = phase === 'saved'
  const open = saved || phase === 'revealed'
  const failed = phase === 'error'
  return (
    <div role="status" aria-atomic="true" className="flex min-h-14 flex-col justify-center">
      {open ? (
        <>
          <p className="text-sm font-semibold text-muted">{saved ? t('saved') : t('found')}</p>
          <h2 className="text-xl font-extrabold">{prize && names(prize)}</h2>
          {saved && earned && <p className="text-sm text-muted">{t('earned', { date: earned })}</p>}
        </>
      ) : (
        <p className={failed ? 'rounded-md bg-retry p-2 text-retry-ink' : 'font-semibold text-muted'}>
          {failed ? t('error') : t('opening')}
        </p>
      )}
    </div>
  )
}
