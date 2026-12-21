import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

export function ReviewEmptyView({ lessonsHref }: { lessonsHref: string }) {
  const t = useTranslations('review')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading title={t('tag')} />
      <StateNotice title={t('emptyTitle')}>{t('emptyBody')}</StateNotice>
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('browse')}</PrimaryAction>
      </Footer>
    </>
  )
}
