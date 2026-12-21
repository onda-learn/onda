export const locales = ['vi', 'en'] as const
export type Locale = (typeof locales)[number]

const isLocale = (v: string | undefined): v is Locale => locales.includes(v as Locale)

// Order of ADR-0005 without a saved member choice: browser language, then installation default.
export function resolveLocale(acceptLanguage: string | null, installationDefault: string | undefined): Locale {
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.trim().split(';')
      const q = Number(params.find((p) => p.trim().startsWith('q='))?.trim().slice(2) ?? 1)
      return { lang: tag.trim().toLowerCase().split('-')[0], q: Number.isNaN(q) ? 0 : q }
    })
    .filter(({ lang, q }) => q > 0 && isLocale(lang))
    .sort((a, b) => b.q - a.q)
  const best = ranked[0]?.lang
  if (isLocale(best)) return best
  return isLocale(installationDefault) ? installationDefault : 'vi'
}
