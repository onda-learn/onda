import { getLocale } from 'next-intl/server'
import { LanguageScreen } from '@/features/access/components/language-screen'
import { memberPage } from '@/features/access/components/member-page'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { isLocale } from '@/server/i18n/resolve-locale'

// Where Done leads. Only these places may ask for it; anything else goes home, as the first-run flow does.
const BACK: Record<string, string> = { profile: '/profile' }

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = '' } = await searchParams
  const back = BACK[next] ?? '/'
  const locale = await getLocale()
  return memberPage(() => (
    <ScreenShell exitHref={back}>
      <LanguageScreen current={isLocale(locale) ? locale : 'vi'} doneHref={back} />
    </ScreenShell>
  ))
}
