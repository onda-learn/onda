import 'server-only'
import { headers } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import { resolveLocale } from '@/server/i18n/resolve-locale'
import { savedLocale } from '@/server/i18n/saved-locale'

export default getRequestConfig(async () => {
  const locale = resolveLocale(await savedLocale(), (await headers()).get('accept-language'), process.env.ONDA_DEFAULT_LOCALE)
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default }
})
