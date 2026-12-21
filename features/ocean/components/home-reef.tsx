import { useTranslations } from 'next-intl'
import { Figure } from '@/features/ocean/components/figure'
import { StarCount } from '@/features/shared/components/star-count'
import { Reef } from '@/features/ocean/components/reef'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import { Avatar } from '@/features/shared/components/avatar'

// The compact reef that opens the home page (E06-REQ-06.1). The whole card opens My Ocean through the one link,
// and the picture holds no text, so nothing moving ever sits under a word or a control.
export function HomeReef({ view, oceanHref, avatar, displayName }: { view: OceanView; oceanHref: string; avatar: string | null; displayName: string }) {
  const t = useTranslations('ocean')
  return (
    <div data-home-reef className="relative mb-5 overflow-hidden rounded-xl border-2 border-line shadow-[0_3px_var(--color-lip)]">
      <Reef corals={view.corals} size="compact" />
      <div className="flex items-start gap-3 px-3 pb-3 pt-2">
        <div className="pt-1.5">
          <Avatar avatar={avatar} displayName={displayName} size={40} />
        </div>
        <div className="min-w-0 flex-1">
          <a href={oceanHref} className="inline-flex min-h-11 items-center text-action font-extrabold after:absolute after:inset-0">
            {t('link')}
          </a>
          {view.state === 'empty' && <p className="mb-2 text-support text-muted">{t('emptyTitle')}</p>}
          <dl className="grid grid-cols-2 gap-2">
            <Figure label={t('stars')} value={<StarCount>{String(view.stars)}</StarCount>} />
            <Figure label={t('streak')} value={t('days', { count: view.streak })} />
          </dl>
        </div>
      </div>
    </div>
  )
}
