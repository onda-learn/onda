import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

export type SummaryData = { headline: string; body: string }

// Shown only after every activity is complete, and after the server confirmed the save.
// A preview of a draft saves nothing, so it makes no such claim.
export function LessonSummary({ summary, lessonsHref, reviewHref, saved = true }: { summary: SummaryData; lessonsHref: string; reviewHref: string; saved?: boolean }) {
  const t = useTranslations('summary')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading tag={t('tag')} title={summary.headline} intro={summary.body} />
      {saved && <StateNotice tone="success">{t('saved')}</StateNotice>}
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('back')}</PrimaryAction>
        <QuietAction href={reviewHref}>{t('review')}</QuietAction>
      </Footer>
    </>
  )
}
