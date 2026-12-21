import { useTranslations } from 'next-intl'
import { Reef } from '@/features/ocean/components/reef'
import { ReefChips } from '@/features/ocean/components/reef-chips'
import { ReefPress } from '@/features/ocean/components/reef-press'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import { Avatar } from '@/features/shared/components/avatar'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'

// The reef is the screen. The numbers sit on it as chips and carry their labels as text for assistive technology.
// One line says what changed. No countdown, no warning, nothing taken away after a break (INV-1).
// `growLessonId` is the lesson whose coral just grew, from the summary link. Any other value grows nothing.
export function MyOceanView({
  view,
  homeHref,
  avatar,
  displayName,
  growLessonId,
}: {
  view: OceanView
  homeHref: string
  avatar: string | null
  displayName: string
  growLessonId?: string
}) {
  const t = useTranslations('ocean')
  const line =
    view.state === 'empty' ? t('emptyBody') : view.state === 'returning' ? t('welcomeBack') : view.latest?.title ? t('changed', { title: view.latest.title }) : t('changedUntitled')
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <Avatar avatar={avatar} displayName={displayName} size={40} />
        <h1 className="text-xl font-extrabold">{t('title')}</h1>
      </div>
      <p className="mb-4 font-bold">{line}</p>
      {/* A press lifts bubbles (E06-REQ-08.4). On the home page the same picture is a link instead. */}
      <ReefPress>
        <Reef corals={view.corals} growLessonId={growLessonId} />
        <div className="pointer-events-none absolute left-2 top-2">
          <ReefChips stars={view.stars} streak={view.streak} corals={view.corals.length} />
        </div>
      </ReefPress>
      <Footer>
        <PrimaryAction href={homeHref}>{view.state === 'empty' ? t('start') : t('lessons')}</PrimaryAction>
      </Footer>
    </>
  )
}
