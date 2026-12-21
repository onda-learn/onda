import { getTranslations } from 'next-intl/server'
import { PrivacyNotice } from '@/features/learning/components/privacy-notice'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenShell } from '@/features/shared/components/screen-shell'

export default async function Page() {
  const t = await getTranslations('privacy')
  return (
    <ScreenShell>
      <PrivacyNotice heading="h1" />
      <Footer>
        <PrimaryAction href="/studio/lessons">{t('back')}</PrimaryAction>
      </Footer>
    </ScreenShell>
  )
}
