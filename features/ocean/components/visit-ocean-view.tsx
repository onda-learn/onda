import { useTranslations } from 'next-intl'
import { Collection } from '@/features/ocean/components/collection'
import { FinishedIslands } from '@/features/ocean/components/my-ocean-view'
import { Reef } from '@/features/ocean/components/reef'
import { ReefPress } from '@/features/ocean/components/reef-press'
import { islandsFor } from '@/features/ocean/services/islands'
import type { TreasureId } from '@/features/ocean/services/treasures'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Avatar } from '@/features/shared/components/avatar'
import { ScreenHeading } from '@/features/shared/components/screen-heading'

// Another member's ocean. It takes a piece count, so no lesson id or title can reach it (E06-REQ-16.1).
export function VisitOceanView({
  name,
  avatar,
  pieces,
  visitorKey,
  treasures,
  collection,
  backHref,
}: {
  name: string
  avatar: string | null
  pieces: number
  visitorKey: string
  treasures?: TreasureId[]
  collection?: React.ReactNode
  backHref: string
}) {
  const t = useTranslations('members')
  const islands = islandsFor(Array.from({ length: pieces }, (_, i) => String(i)))
  return (
    <div className="flex flex-1 flex-col wide:grid wide:grid-cols-[58fr_42fr] wide:content-start wide:items-start wide:gap-x-10">
      <div className="flex flex-col wide:col-start-2">
        <a
          href={backHref}
          className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-primary"
        >
          <span aria-hidden>‹</span>
          {t('title')}
        </a>
      </div>
      <div className="mb-4 flex items-center gap-3 wide:col-start-2">
        <Avatar avatar={avatar} displayName={name} size={40} />
        <h1 className="min-w-0 break-words text-xl font-extrabold">{t('ocean', { name })}</h1>
      </div>
      <ReefPress className="wide:col-start-1 wide:row-span-4 wide:row-start-1">
        <Reef island={islands.at(-1)!} visitorKey={visitorKey} treasures={treasures} />
      </ReefPress>
      <FinishedIslands islands={islands} visitorKey={visitorKey} />
      <div className="wide:col-start-2">{collection}</div>
    </div>
  )
}

// One answer for an unknown, suspended or removed member, so an address tells nothing about who was here (E06-REQ-15.3).
export function MemberNotFound({ backHref }: { backHref: string }) {
  const t = useTranslations('members')
  return (
    <>
      <ScreenHeading title={t('notFoundTitle')} intro={t('notFoundBody')} />
      <Footer>
        <PrimaryAction href={backHref}>{t('title')}</PrimaryAction>
      </Footer>
    </>
  )
}

// Plain tiles under a visitor's words: no course name and nothing to open (E06-REQ-15.2).
export function VisitorTreasures({ items, retryHref }: { items: TreasureId[]; retryHref: string }) {
  const t = useTranslations('members')
  return (
    <Collection
      // The same treasure can be found twice, so the place is the id. A tile shows no date.
      items={items.map((item, i) => ({ id: String(i), item, title: null, created_at: '' }))}
      retryHref={retryHref}
      heading={t('treasures')}
      emptyText={t('noTreasures')}
    />
  )
}
