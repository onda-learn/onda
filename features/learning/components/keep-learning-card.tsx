import { useTranslations } from 'next-intl'
import type { KeepLearningTarget } from '@/features/learning/services/choose-keep-learning'
import { PrimaryAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'

// The one card that answers "what do I learn today?" (E06-REQ-08.5): the target lesson, its size, the member's
// progress in it as text and a bar, and the page's only primary action. With nothing left to learn, it says so and
// offers the Lessons tab. With no lessons at all, it says that. No overdue work, no countdown (INV-1).
export function KeepLearningCard({ target, hasLessons, lessonsHref }: { target: KeepLearningTarget | null; hasLessons: boolean; lessonsHref: string }) {
  const t = useTranslations('home')
  const list = useTranslations('lessonList')
  if (!target) {
    return (
      <section className="mb-6 flex flex-col gap-3">
        {hasLessons ? (
          <>
            <StateNotice tone="success">{t('allDone')}</StateNotice>
            <PrimaryAction href={lessonsHref}>{t('openLessons')}</PrimaryAction>
          </>
        ) : (
          <StateNotice title={list('emptyTitle')}>{list('emptyBody')}</StateNotice>
        )}
      </section>
    )
  }
  const percent = target.activityCount > 0 ? Math.min(100, Math.round((target.completed / target.activityCount) * 100)) : 0
  return (
    <section aria-labelledby="keep-learning-title" className="mb-6 rounded-xl border-2 border-line p-4 shadow-[0_3px_var(--color-lip)]">
      <p className="text-label font-extrabold uppercase tracking-[1.35px] text-muted">{t('upNext')}</p>
      <h2 id="keep-learning-title" className="mt-1 break-words text-xl font-extrabold leading-tight tracking-[-0.5px]">
        {target.title}
      </h2>
      <p className="mt-1 text-support text-muted">{list('activities', { count: target.activityCount })}</p>
      <div data-progress-bar aria-hidden className="mt-3 h-[7px] rounded-full bg-track">
        <div className="h-full rounded-full bg-progress" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-support font-semibold text-muted">{t('progress', { done: target.completed, total: target.activityCount })}</p>
      <div className="mt-4">
        <PrimaryAction href={target.href} describedBy="keep-learning-title">
          {t('keepLearning')}
        </PrimaryAction>
      </div>
    </section>
  )
}
