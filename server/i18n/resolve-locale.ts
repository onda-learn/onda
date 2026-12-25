export const locales = ['vi', 'en'] as const
export type Locale = (typeof locales)[number]

export const isLocale = (v: string | null | undefined): v is Locale => locales.includes(v as Locale)

// Order of ADR-0048: the member's saved choice, the visitor's cookie, the browser language, the installation default.
export function resolveLocale(
  saved: string | null,
  visitor: string | null | undefined,
  acceptLanguage: string | null,
  installationDefault: string | undefined,
): Locale {
  if (isLocale(saved)) return saved
  if (isLocale(visitor)) return visitor
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.trim().split(';')
      const q = Number(
        params
          .find((p) => p.trim().startsWith('q='))
          ?.trim()
          .slice(2) ?? 1,
      )
      return { lang: tag.trim().toLowerCase().split('-')[0], q: Number.isNaN(q) ? 0 : q }
    })
    .filter(({ lang, q }) => q > 0 && isLocale(lang))
    .sort((a, b) => b.q - a.q)
  const best = ranked[0]?.lang
  if (isLocale(best)) return best
  return isLocale(installationDefault) ? installationDefault : 'vi'
}
