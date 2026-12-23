import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

// Shows no lesson content: the learner has lost access to it.
export function AccessLostView({ lessonsHref }: { lessonsHref: string }) {
  const t = useTranslations('accessLost')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading title={t('title')} />
      <StateNotice tone="warning" alert>
        {t('body')}
      </StateNotice>
      <Footer>
        <PrimaryAction href={lessonsHref}>{t('back')}</PrimaryAction>
      </Footer>
    </>
  )
}
