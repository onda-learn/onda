import { useTranslations } from 'next-intl'
import { Reef } from '@/features/ocean/components/reef'
import { ReefChips } from '@/features/ocean/components/reef-chips'
import { islandsFor } from '@/features/ocean/services/islands'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import type { TreasureId } from '@/features/ocean/services/treasures'

// The island being built is the main picture of the home page (E06-REQ-08.3). The star total and the streak sit on it as two small
// chips, each on a solid background so the text holds over the artwork. The whole picture is the link to My Ocean;
// its name is text for assistive technology, so no label covers the reef.
export function HomeReef({
  view,
  oceanHref,
  treasures,
}: {
  view: OceanView
  oceanHref: string
  treasures?: TreasureId[]
}) {
  const t = useTranslations('ocean')
  return (
    <div
      data-home-reef
      className="relative mb-4 overflow-hidden rounded-xl border-2 border-line shadow-[0_3px_var(--color-lip)] wide:col-start-1 wide:row-span-3 wide:row-start-1"
    >
      <Reef
        island={islandsFor(view.corals.map((c) => c.lessonId)).at(-1)!}
        visitorKey={view.visitorKey}
        size="compact"
        treasures={treasures}
      />
      <a
        href={oceanHref}
        className="absolute inset-0 rounded-xl focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-primary"
      >
        <span className="sr-only">{t('link')}</span>
      </a>
      <div data-reef-overlay className="pointer-events-none absolute inset-2 flex flex-col items-start justify-between">
        <ReefChips stars={view.stars} streak={view.streak} />
      </div>
    </div>
  )
}
