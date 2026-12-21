import { useTranslations } from 'next-intl'
import { StarCount } from '@/features/shared/components/star-count'

const CHIP = 'pointer-events-none inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-extrabold text-ink shadow-[0_2px_var(--color-lip)]'

// The small solid chips that sit on a reef: stars, the learning streak and, with `corals`, the coral count as text for assistive technology only (the reef shows it).
// Each number keeps its label as text for assistive technology. A zero streak says nothing useful and reads cold, so
// its chip waits for the first learning day.
export function ReefChips({ stars, streak, corals }: { stars: number; streak: number; corals?: number }) {
  const t = useTranslations('ocean')
  return (
    <ul className="flex flex-wrap gap-2">
      {corals !== undefined && (
        <li data-chip="corals" className="sr-only">
          {t('corals')}: {corals}
        </li>
      )}
      <li data-chip="stars" className={CHIP}>
        <span className="sr-only">{t('stars')}</span>
        <StarCount>{String(stars)}</StarCount>
      </li>
      {streak > 0 && (
        <li data-chip="streak" className={CHIP}>
          {t('streak', { count: streak })}
        </li>
      )}
    </ul>
  )
}
