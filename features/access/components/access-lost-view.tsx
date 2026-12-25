import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'

// Shows no lesson content. The learner lost one lesson, or the member lost their account's access to Onda. The text
// never tells whether the account was suspended or removed.
export function AccessLostView({ lost, backHref }: { lost: 'lesson' | 'account'; backHref: string }) {
  const t = useTranslations(lost === 'account' ? 'accountLost' : 'accessLost')
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading title={t('title')} />
      <StateNotice tone="warning" alert>
        {t('body')}
      </StateNotice>
      <Footer>
        <PrimaryAction href={backHref}>{t('back')}</PrimaryAction>
      </Footer>
    </>
  )
}
