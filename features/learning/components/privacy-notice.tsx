import { useTranslations } from 'next-intl'

// Tells the learner who can see their progress (docs/features/learning-progress.md). Secondary text: it must not compete with the question.
export function PrivacyNotice({ heading: Heading = 'h2' }: { heading?: 'h1' | 'h2' }) {
  const t = useTranslations('privacy')
  return (
    <aside className="text-label leading-snug text-muted">
      <Heading className="font-bold text-ink">{t('title')}</Heading>
      <p>{t('body')}</p>
    </aside>
  )
}
