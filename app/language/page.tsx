import { getLocale } from 'next-intl/server'
import { LanguageScreen } from '@/features/access/components/language-screen'
import { memberPage } from '@/features/access/components/member-page'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { isLocale } from '@/server/i18n/resolve-locale'

export default async function Page() {
  const locale = await getLocale()
  return memberPage(() => (
    <ScreenShell exitHref="/lessons">
      <LanguageScreen current={isLocale(locale) ? locale : 'vi'} />
    </ScreenShell>
  ))
}
