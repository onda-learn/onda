import { cookies } from 'next/headers'
import type { Locale } from '@/server/i18n/resolve-locale'

// The language this browser chose, for the screens before sign-in (ADR-0005 decision 1).
export const VISITOR_LOCALE_COOKIE = 'onda_locale'

export async function setVisitorLocale(locale: Locale) {
  ;(await cookies()).set(VISITOR_LOCALE_COOKIE, locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
}
