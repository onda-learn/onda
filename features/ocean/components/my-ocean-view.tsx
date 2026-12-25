import { useTranslations } from 'next-intl'
import { Reef } from '@/features/ocean/components/reef'
import { ReefChips } from '@/features/ocean/components/reef-chips'
import { ReefPress } from '@/features/ocean/components/reef-press'
import { islandsFor } from '@/features/ocean/services/islands'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import type { TreasureId } from '@/features/ocean/services/treasures'
import { Avatar } from '@/features/shared/components/avatar'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'

// The reef being built is the screen, with the finished islands below as small pictures, newest first. The numbers sit on it as chips and carry their labels as text for assistive technology.
// From 761 px the island is the left column, the rest beside it (E08-REQ-25).
// One line says what changed. No countdown, no warning, nothing taken away after a break (INV-1).
// `growLessonId` is the lesson whose piece just grew, from the summary link. Any other value grows nothing.
export function MyOceanView({
  view,
  homeHref,
  avatar,
  displayName,
  growLessonId,
  collection,
  treasures,
}: {
  view: OceanView
  homeHref: string
  avatar: string | null
  displayName: string
  growLessonId?: string
  collection?: React.ReactNode
  treasures?: TreasureId[]
}) {
  const t = useTranslations('ocean')
  const line =
    view.state === 'empty'
      ? t('emptyBody')
      : view.state === 'returning'
        ? t('welcomeBack')
        : view.latest?.title
          ? t('changed', { title: view.latest.title })
          : t('changedUntitled')
  const islands = islandsFor(
    view.corals.map((c) => c.lessonId),
    growLessonId,
  )
  const finished = islands.slice(0, -1).reverse()
  return (
    <div className="flex flex-1 flex-col wide:grid wide:grid-cols-[58fr_42fr] wide:content-start wide:items-start wide:gap-x-10">
      <div className="mb-3 flex items-center gap-3 wide:col-start-2">
        <Avatar avatar={avatar} displayName={displayName} size={40} />
        <h1 className="text-xl font-extrabold">{t('title')}</h1>
      </div>
      <p className="mb-4 font-bold wide:col-start-2">{line}</p>
      {/* A press lifts bubbles (E06-REQ-08.4). On the home page the same picture is a link instead. */}
      <ReefPress className="wide:col-start-1 wide:row-span-4 wide:row-start-1">
        <Reef island={islands.at(-1)!} visitorKey={view.visitorKey} treasures={treasures} />
        <div data-reef-overlay className="pointer-events-none absolute left-2 top-2">
          <ReefChips stars={view.stars} streak={view.streak} pieces={view.corals.length} />
        </div>
      </ReefPress>
      {finished.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 wide:col-start-2 wide:mt-0">
          {finished.map((island) => (
            <li key={island.number} data-finished-island>
              <Reef island={island} visitorKey={view.visitorKey} size="thumb" />
              <span className="sr-only">{t('islandDone', { number: island.number })}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-col wide:col-start-2 wide:mt-6">
        {collection}
        <Footer>
          <PrimaryAction href={homeHref}>{view.state === 'empty' ? t('start') : t('lessons')}</PrimaryAction>
        </Footer>
      </div>
    </div>
  )
}
