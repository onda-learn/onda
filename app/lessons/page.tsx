import { getTranslations } from 'next-intl/server'
import { memberPage } from '@/features/access/components/member-page'
import { QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { StateNotice } from '@/features/shared/components/state-notice'

// Placeholder: story 1.1 replaces it with the lesson list. It shows no overdue work or reminder (INV-1).
export default async function Page() {
  const t = await getTranslations()
  return memberPage(() => (
    <ScreenShell>
      <ScreenHeading title={t('lessonList.title')} />
      <StateNotice title={t('lessonList.emptyTitle')}>{t('lessonList.emptyBody')}</StateNotice>
      <QuietAction href="/profile">{t('profile.title')}</QuietAction>
    </ScreenShell>
  ))
}
