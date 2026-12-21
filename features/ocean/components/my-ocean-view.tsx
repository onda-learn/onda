import { useTranslations } from 'next-intl'
import { Figure } from '@/features/ocean/components/figure'
import { Reef } from '@/features/ocean/components/reef'
import type { OceanView } from '@/features/ocean/services/build-ocean-view'
import { Avatar } from '@/features/shared/components/avatar'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StarCount } from '@/features/shared/components/star-count'
import { StateNotice } from '@/features/shared/components/state-notice'

// The reef is the picture; the sentence and the labelled numbers are the same facts as text.
// No countdown, no warning, nothing taken away after a break (INV-1).
// `growLessonId` is the lesson whose coral just grew, from the summary link. Any other value grows nothing.
export function MyOceanView({
  view,
  lessonsHref,
  avatar,
  displayName,
  growLessonId,
}: {
  view: OceanView
  lessonsHref: string
  avatar: string | null
  displayName: string
  growLessonId?: string
}) {
  const t = useTranslations('ocean')
  return (
    <>
      <div className="mb-3">
        <Avatar avatar={avatar} displayName={displayName} size={48} />
      </div>
      <ScreenHeading title={t('title')} intro={t('audience')} />
      {view.state === 'empty' ? (
        <StateNotice title={t('emptyTitle')}>{t('emptyBody')}</StateNotice>
      ) : (
        <div className="flex flex-col gap-2">
          {view.state === 'returning' && <StateNotice tone="success">{t('welcomeBack')}</StateNotice>}
          <p className="font-bold">{view.latest?.title ? t('changed', { title: view.latest.title }) : t('changedUntitled')}</p>
        </div>
      )}
      <div className="mt-4">
        <Reef corals={view.corals} growLessonId={growLessonId} />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        <Figure label={t('corals')} value={String(view.corals.length)} />
        <Figure label={t('stars')} value={<StarCount>{String(view.stars)}</StarCount>} />
        <Figure label={t('streak')} value={t('days', { count: view.streak })} />
      </dl>
      <Footer>
        <PrimaryAction href={lessonsHref}>{view.state === 'empty' ? t('start') : t('lessons')}</PrimaryAction>
      </Footer>
    </>
  )
}
