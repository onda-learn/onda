import { useTranslations } from 'next-intl'
import type { Rewards } from '@/features/ocean/services/derive-ocean'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StarCount } from '@/features/shared/components/star-count'
import { StateNotice } from '@/features/shared/components/state-notice'

export type SummaryData = { headline: string; body: string }

// One line for each reward this completion earned. A repeat with no reward shows none (E06-REQ-04.1).
function RewardLines({ rewards }: { rewards: Rewards }) {
  const t = useTranslations('summary')
  const lines = [
    { id: 'daily', label: t('rewardDaily'), stars: rewards.daily },
    { id: 'lesson', label: t('rewardLesson'), stars: rewards.lesson },
    { id: 'bonus', label: t('rewardBonus', { days: rewards.bonus?.days ?? 0 }), stars: rewards.bonus?.stars ?? 0 },
  ].filter((l) => l.stars > 0)
  if (lines.length === 0) return null
  return (
    <section aria-labelledby="rewards-title" className="mt-4">
      <h2 id="rewards-title" className="text-label font-extrabold uppercase tracking-[1.35px] text-primary">
        {t('rewardsTitle')}
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {lines.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-3 rounded-lg bg-tile px-4 py-2.5">
            <span className="font-semibold">{l.label}</span>
            <StarCount label={t('rewardStars', { count: l.stars })}>{`+${l.stars}`}</StarCount>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Shown only after every activity is complete, and after the server confirmed the save.
// A preview of a draft saves nothing, so it makes no such claim.
export function LessonSummary({
  summary,
  lessonsHref,
  reviewHref,
  oceanHref,
  rewards = null,
  saved = true,
}: {
  summary: SummaryData
  lessonsHref: string
  reviewHref: string
  oceanHref: string
  rewards?: Rewards | null
  saved?: boolean
}) {
  const t = useTranslations('summary')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading tag={t('tag')} title={summary.headline} intro={summary.body} />
      {saved && <StateNotice tone="success">{t('saved')}</StateNotice>}
      {rewards && <RewardLines rewards={rewards} />}
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('back')}</PrimaryAction>
        <QuietAction href={oceanHref}>{t('ocean')}</QuietAction>
        <QuietAction href={reviewHref}>{t('review')}</QuietAction>
      </Footer>
    </>
  )
}
