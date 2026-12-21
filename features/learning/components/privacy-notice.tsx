import { useTranslations } from 'next-intl'

// Tells the learner who can see their progress (docs/features/learning-progress.md).
export function PrivacyNotice({ heading: Heading = 'h2' }: { heading?: 'h1' | 'h2' }) {
  const t = useTranslations('privacy')
  return (
    <aside className="rounded-lg border-2 border-line px-4 py-3.5 text-support leading-relaxed text-muted">
      <Heading className="mb-1 font-bold text-ink">{t('title')}</Heading>
      <p>{t('body')}</p>
    </aside>
  )
}
