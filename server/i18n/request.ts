import 'server-only'
import { cookies, headers } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import { resolveLocale } from '@/server/i18n/resolve-locale'
import { savedLocale } from '@/server/i18n/saved-locale'
import { VISITOR_LOCALE_COOKIE } from '@/server/i18n/visitor-locale'
import { defaultLocale } from '@/server/settings/default-locale'

export default getRequestConfig(async () => {
  const locale = resolveLocale(
    await savedLocale(),
    (await cookies()).get(VISITOR_LOCALE_COOKIE)?.value,
    (await headers()).get('accept-language'),
    defaultLocale(),
  )
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default }
})
