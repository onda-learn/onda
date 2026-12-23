import en from '@/messages/en.json'
import vi from '@/messages/vi.json'
import { DECLINED_KEY } from '@/features/companion/conversation'
import type { Topic } from '@/server/agents/declined'
import { locales, type Locale } from '@/server/i18n/resolve-locale'

// The three fixed replies in every language the app has, so a reply can show in the language the learner wrote in.
// Only these strings go to the browser, not the catalogues.
export type DeclinedTexts = Record<Locale, Record<Topic, string>>

const catalogues = { en, vi } satisfies Record<Locale, { companion: Record<string, string> }>

export const declinedTexts = (): DeclinedTexts =>
  Object.fromEntries(
    locales.map((l) => [
      l,
      Object.fromEntries(Object.entries(DECLINED_KEY).map(([topic, key]) => [topic, catalogues[l].companion[key]])),
    ]),
  ) as DeclinedTexts
