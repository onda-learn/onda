import { useTranslations } from 'next-intl'
import type { Rewards } from '@/features/ocean/services/derive-ocean'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StarCount } from '@/features/shared/components/star-count'

export type SummaryData = { headline: string }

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
      <h2 id="rewards-title" className="sr-only">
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
export function LessonSummary({
  summary,
  homeHref,
  reviewHref,
  oceanHref,
  mapHref = null,
  rewards = null,
  companion,
  offers = [],
}: {
  summary: SummaryData
  homeHref: string
  reviewHref: string
  oceanHref: string
  // The map of the course that holds this lesson, when one does.
  mapHref?: string | null
  rewards?: Rewards | null
  // The invitation to Mây, when the installation has a model configured.
  offers?: { id: string; href: string; title: string }[]
  companion?: React.ReactNode
}) {
  const t = useTranslations('summary')
  const chest = useTranslations('courseTreasure')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading title={summary.headline} />
      {rewards && <RewardLines rewards={rewards} />}
      {companion && <div className="mt-4">{companion}</div>}
      <Footer>
        {offers.map((o) => (
          <QuietAction key={o.id} href={o.href}>
            {chest('offer', { title: o.title })}
          </QuietAction>
        ))}
        <PrimaryAction href={homeHref}>{t('back')}</PrimaryAction>
        {mapHref && <QuietAction href={mapHref}>{t('map')}</QuietAction>}
        <QuietAction href={oceanHref}>{t('ocean')}</QuietAction>
        <QuietAction href={reviewHref}>{t('review')}</QuietAction>
      </Footer>
    </>
  )
}
