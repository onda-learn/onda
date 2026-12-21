import { deriveOcean } from '@/features/ocean/services/derive-ocean'
import type { OceanFacts } from '@/server/privileged/ocean-reads'

// Public files in `public/my-ocean/`, copied from `assets/onda/my-ocean/`. They share a bottom anchor.
const ARTWORK = ['coral-1', 'coral-2', 'coral-3', 'coral-4', 'branch', 'plate', 'fan', 'kelp', 'tube']

export type Coral = { lessonId: string; art: string }
// empty: no completed lesson. returning: lessons done, no streak today or yesterday. growing: the rest.
export type OceanView = {
  state: 'empty' | 'growing' | 'returning'
  stars: number
  streak: number
  // Learning-day numbers for the greeting (`greetingKey`).
  lastDay: number | null
  today: number
  corals: Coral[]
  // The lesson of the newest coral. A null title means the lesson was removed.
  latest: { title: string | null } | null
}

// The same lesson always draws the same artwork, whatever the other corals are.
function artFor(lessonId: string) {
  let h = 0
  for (const ch of lessonId) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return `/my-ocean/${ARTWORK[h % ARTWORK.length]}.svg`
}

export function buildOceanView(facts: OceanFacts, timeZone: string, now: string): OceanView {
  const ocean = deriveOcean({ ...facts, timeZone, now })
  const corals = ocean.lessons.map((l): Coral => ({ lessonId: l.lessonId, art: artFor(l.lessonId) }))
  const newest = ocean.lessons.at(-1)
  return {
    state: corals.length === 0 ? 'empty' : ocean.streak === 0 ? 'returning' : 'growing',
    stars: ocean.stars.total,
    streak: ocean.streak,
    lastDay: ocean.lastDay,
    today: ocean.today,
    corals,
    latest: newest ? { title: facts.titles[newest.lessonId] ?? null } : null,
  }
}
