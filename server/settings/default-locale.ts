// Relative import: a command runs this file without the `@/` alias.
import { isLocale, type Locale } from '../i18n/resolve-locale.ts'

// The installation's default language, as `ONDA_DEFAULT_LOCALE`. Vietnamese when unset or unsupported (ADR-0005).
export function defaultLocale(value: string | undefined = process.env.ONDA_DEFAULT_LOCALE): Locale {
  return isLocale(value) ? value : 'vi'
}
