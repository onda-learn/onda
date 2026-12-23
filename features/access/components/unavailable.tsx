import { useTranslations } from 'next-intl'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { StateNotice } from '@/features/shared/components/state-notice'

export function Unavailable() {
  const t = useTranslations('unavailable')
  return (
    <ScreenShell>
      <StateNotice tone="warning" alert title={t('title')}>
        {t('body')}
      </StateNotice>
    </ScreenShell>
  )
}
