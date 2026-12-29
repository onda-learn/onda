import { useTranslations } from 'next-intl'
import { Chest } from './chest'
import { ChestLink } from './chest-link'

// One chest names its course. A course the learner can no longer read has no title. Several share one tile.
export type WaitingChest = { href: string; title: string | null } | { href: string; count: number }

// What waits to be opened, on the home page and the lesson summary.
export function ChestOffer({ chest }: { chest: WaitingChest }) {
  const t = useTranslations('courseTreasure')
  const label =
    'count' in chest
      ? t('waiting', { count: chest.count })
      : chest.title
        ? t('offer', { title: chest.title })
        : t('open')
  return (
    <ChestLink
      href={chest.href}
      className="flex min-h-11 items-center gap-3 rounded-lg bg-tile px-4 py-2.5 text-sm font-bold text-primary"
    >
      <span aria-hidden className="relative -mx-3 h-12 w-19 shrink-0">
        <Chest item={null} />
      </span>
      <span className="min-w-0 flex-1 break-words">{label}</span>
      <span aria-hidden className="text-xl">
        ›
      </span>
    </ChestLink>
  )
}
