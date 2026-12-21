import { deriveOcean } from '@/features/ocean/services/derive-ocean'
import type { OceanFacts } from '@/server/privileged/ocean-reads'

// One coral per completed lesson, oldest first. `islandsFor` gives each its island and slot.
export type Coral = { lessonId: string }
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

export function buildOceanView(facts: OceanFacts, timeZone: string, now: string): OceanView {
  const ocean = deriveOcean({ ...facts, timeZone, now })
  const corals = ocean.lessons.map((l): Coral => ({ lessonId: l.lessonId }))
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
