import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { QuietAction } from '@/features/shared/components/actions'
import { treasureThumb, type Discovery } from '../services/treasures'
import { ChestLink } from './chest-link'

type Entry = Omit<Discovery, 'course_id' | 'opened_at'> & { href?: string }
export function Collection({
  items,
  retryHref,
  heading,
  emptyText,
}: {
  items: Entry[] | null
  retryHref: string
  // For a visitor: the default heading and empty text speak to the owner.
  heading?: string
  emptyText?: string
}) {
  const t = useTranslations('courseTreasure')
  // A waiting chest must never be folded away, so it leads and widens the first page.
  const sorted = [...(items ?? [])].sort((a, b) => Number(!!a.item) - Number(!!b.item))
  const shown = Math.max(6, sorted.filter((entry) => !entry.item).length)
  return (
    <section id="treasures" aria-labelledby="collection-heading" className="mt-5">
      <h2 id="collection-heading" className="mb-3 text-lg font-extrabold">
        {heading ?? t('collection')}
      </h2>
      {items === null ? (
        <>
          <p role="alert">{t('loadError')}</p>
          <QuietAction href={retryHref}>{t('retry')}</QuietAction>
        </>
      ) : items.length === 0 ? (
        <p className="text-muted">{emptyText ?? t('empty')}</p>
      ) : (
        <>
          <Grid items={sorted.slice(0, shown)} />
          {sorted.length > shown && (
            <details className="mt-2">
              <summary className="min-h-11 cursor-pointer content-center text-sm font-bold text-primary">
                {t('more', { count: sorted.length - shown })}
              </summary>
              <Grid items={sorted.slice(shown)} />
            </details>
          )}
        </>
      )}
    </section>
  )
}

function Grid({ items }: { items: Entry[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2">
      {items.map((entry) => (
        <li key={entry.id}>
          <Tile entry={entry} />
        </li>
      ))}
    </ul>
  )
}

function Tile({ entry }: { entry: Entry }) {
  const t = useTranslations('courseTreasure')
  const names = useTranslations('treasureNames')
  // Without an address the tile is a picture, not a link.
  const Anchor = !entry.href ? 'div' : entry.item ? 'a' : ChestLink
  return (
    <Anchor
      className="flex h-full min-h-11 flex-col items-center justify-center rounded-xl bg-tile p-2 text-center text-xs font-bold text-tile-ink"
      href={entry.href!}
    >
      {entry.item ? (
        <>
          <Image alt="" width={64} height={64} unoptimized src={treasureThumb(entry.item)} />
          {names(entry.item)}
        </>
      ) : (
        <>
          <span className="text-sm">{t('open')}</span>
          {/* Tells several waiting chests apart. */}
          {entry.title && <span className="mt-1 line-clamp-2 font-medium">{entry.title}</span>}
        </>
      )}
    </Anchor>
  )
}
