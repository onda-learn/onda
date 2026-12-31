'use client'

import { useEffect, useEffectEvent, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { ActivityLabel } from '@/features/learning/components/activity-label'
import { ActivityProgress } from '@/features/learning/components/activity-progress'
import { SlideCard } from '@/features/learning/components/slide-card'
import type { VideoLesson } from '@/features/learning/components/lesson-video-view'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { finishKey, type Left } from '@/features/learning/resume'
import type { Slide } from '@/server/lessons/lesson-content'

export type SlidesLesson = Pick<
  VideoLesson,
  | 'lessonTitle'
  | 'activityIndex'
  | 'activityCount'
  | 'completed'
  | 'activityHrefs'
  | 'activityTitle'
  | 'activityDescription'
  | 'activityOptional'
  | 'activityTitles'
>

// The slide in view, and the three ways to move: the controls, a swipe and the arrow keys. No move goes past either end.
// The saving of completion lives with the caller: it sees `index` reach the last slide.
export function LessonSlidesView({
  lesson,
  slides,
  index,
  onIndex,
  nextHref,
  skipHref,
  left,
  saveFailed = false,
  imageUrls,
  companion,
  onRetrySave,
}: {
  lesson: SlidesLesson
  slides: Slide[]
  index: number
  onIndex: (index: number) => void
  // Where the activity after this one is.
  nextHref: string
  // Where Skip leads, on an optional activity still open.
  skipHref?: string
  // What the learner still has to finish. It takes the place of Continue on the last slide.
  left?: Left
  saveFailed?: boolean
  // A signed address for each slide id that has a picture.
  imageUrls?: Record<string, string>
  companion?: React.ReactNode
  onRetrySave?: () => void
}) {
  const t = useTranslations('lesson')
  const tq = useTranslations('quiz')
  const last = slides.length - 1
  const go = (to: number) => onIndex(Math.min(last, Math.max(0, to)))
  const slide = slides[index]!

  // The keys act unless the learner is typing or a dialog, such as Mây's conversation, is open.
  const step = useEffectEvent((by: number) => go(index + by))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const target = e.target instanceof HTMLElement ? e.target : null
      if (
        target?.closest('input, textarea, select, [contenteditable="true"]') ||
        document.querySelector('[role="dialog"]')
      )
        return
      step(e.key === 'ArrowRight' ? 1 : -1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // A touch or pen drag that is mostly sideways. A mouse drag selects text instead.
  const start = useRef<{ x: number; y: number } | null>(null)

  return (
    <>
      <ActivityProgress
        current={lesson.activityIndex}
        total={lesson.activityCount}
        completed={lesson.completed}
        hrefs={lesson.activityHrefs}
        titles={lesson.activityTitles}
      />
      <ScreenHeading title={lesson.lessonTitle} />
      <ActivityLabel
        title={lesson.activityTitle}
        description={lesson.activityDescription}
        isOptional={lesson.activityOptional}
      />
      <section
        aria-label={t('slideLabel', { current: index + 1, total: slides.length })}
        data-slide={slide.layout}
        className="flex min-h-72 touch-pan-y flex-col rounded-xl border-2 border-line p-4"
        onPointerDown={(e) => {
          start.current = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }
        }}
        onPointerUp={(e) => {
          const from = start.current
          start.current = null
          if (!from) return
          const dx = e.clientX - from.x
          if (Math.abs(dx) >= 50 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - from.y)) go(index + (dx < 0 ? 1 : -1))
        }}
        onPointerCancel={() => {
          start.current = null
        }}
      >
        <SlideCard key={slide.id} slide={slide} imageUrl={imageUrls?.[slide.id]} />
      </section>
      <p role="status" className="mt-3 text-center text-sm font-semibold text-muted">
        {t('slidePlace', { current: index + 1, total: slides.length })}
      </p>
      {saveFailed && (
        <div className="mt-4">
          <StateNotice tone="error" alert>
            {tq('saveFailed')}
          </StateNotice>
        </div>
      )}
      {companion && <div className="mt-4">{companion}</div>}
      <Footer pinned>
        {saveFailed ? (
          <>
            <PrimaryAction onClick={onRetrySave}>{tq('retrySave')}</PrimaryAction>
            <QuietAction href={nextHref}>{t('slideContinue')}</QuietAction>
          </>
        ) : index === last ? (
          <PrimaryAction href={nextHref}>{left ? t(finishKey[left.kind]) : t('slideContinue')} →</PrimaryAction>
        ) : (
          <PrimaryAction onClick={() => go(index + 1)}>{t('slideNext')} →</PrimaryAction>
        )}
        <QuietAction disabled={index === 0} onClick={() => go(index - 1)}>
          {t('slideBack')}
        </QuietAction>
        {/* Continue already leads there on the last slide and after a failed save. */}
        {skipHref && !saveFailed && index !== last && <QuietAction href={skipHref}>{t('skipOptional')}</QuietAction>}
      </Footer>
    </>
  )
}
