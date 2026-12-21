import { useTranslations } from 'next-intl'
import { Reef } from '@/features/ocean/components/reef'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import { StarCount } from '@/features/shared/components/star-count'

const CHIP = 'pointer-events-none inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-support font-extrabold text-ink shadow-[0_2px_var(--color-lip)]'

// The reef is the main picture of the home page (E06-REQ-08.3). The star total and the streak sit on it as two small
// chips, each on a solid background so the text holds over the artwork. The whole picture is the link to My Ocean;
// its name is text for assistive technology, so no label covers the reef.
export function HomeReef({ view, oceanHref }: { view: OceanView; oceanHref: string }) {
  const t = useTranslations('ocean')
  const home = useTranslations('home')
  return (
    <div data-home-reef className="relative mb-4 overflow-hidden rounded-xl border-2 border-line shadow-[0_3px_var(--color-lip)]">
      <Reef corals={view.corals} size="compact" />
      <a href={oceanHref} className="absolute inset-0 rounded-xl focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-primary">
        <span className="sr-only">{t('link')}</span>
      </a>
      <div data-reef-overlay className="pointer-events-none absolute inset-2 flex flex-col items-start justify-between">
        <ul className="flex flex-wrap gap-2">
          <li data-chip="stars" className={CHIP}>
            <span className="sr-only">{t('stars')}</span>
            <StarCount>{String(view.stars)}</StarCount>
          </li>
          {/* A zero streak says nothing useful and reads cold, so the chip waits for the first learning day. */}
          {view.streak > 0 && (
            <li data-chip="streak" className={CHIP}>
              {home('streakChip', { count: view.streak })}
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
