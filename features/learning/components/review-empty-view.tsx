import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

export function ReviewEmptyView({ lessonsHref }: { lessonsHref: string }) {
  const t = useTranslations('review')
  return (
    <>
      <ScreenHeading title={t('tag')} />
      <StateNotice title={t('emptyTitle')} />
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('browse')}</PrimaryAction>
      </Footer>
    </>
  )
}
