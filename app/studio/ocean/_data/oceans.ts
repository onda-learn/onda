import type { Coral, OceanView } from '@/features/ocean/services/build-ocean-view'
import { SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'

const corals = (n: number): Coral[] => Array.from({ length: n }, (_, i) => ({ lessonId: `lesson-${i}` }))

// Learning-day numbers: today is day 100.
export const TODAY = 100
const KEY = `studio|${TODAY}`

// `?day=N` shows the reef on another day: the same member, other visitors.
export const onDay = (view: OceanView, day: string | string[] | undefined): OceanView => {
  const n = Number(Array.isArray(day) ? day[0] : day)
  return Number.isInteger(n) && n > 0 ? { ...view, visitorKey: `studio|${n}` } : view
}

const [one, two, three, four] = SCENE_ORDER.map((name) => SLOTS[name]) as [number, number, number, number]
const latest = { title: 'Ask follow-up questions' }
const growing = (n: number): OceanView => ({
  state: 'growing',
  stars: 90,
  streak: 9,
  lastDay: TODAY,
  today: TODAY,
  visitorKey: KEY,
  corals: corals(n),
  latest,
})

export const oceans: Record<
  'empty' | 'small' | 'second' | 'large' | 'returning' | 'full' | 'full-2' | 'full-3' | 'full-4',
  OceanView
> = {
  empty: {
    state: 'empty',
    stars: 0,
    streak: 0,
    lastDay: null,
    today: TODAY,
    visitorKey: KEY,
    corals: [],
    latest: null,
  },
  small: {
    state: 'growing',
    stars: 17,
    streak: 3,
    lastDay: TODAY,
    today: TODAY,
    visitorKey: KEY,
    corals: corals(4),
    latest: { title: 'Ask follow-up questions' },
  },
  // The first island is full and the second holds three: home shows the second, My Ocean shows both.
  second: growing(one + 3),
  // More than one cycle: the four islands are full and the first scene starts again with five pieces.
  large: { ...growing(one + two + three + four + 5), stars: 604, streak: 21 },
  // The island being built is full: the first, then the second, third and fourth with the ones before it finished.
  full: growing(one),
  'full-2': growing(one + two),
  'full-3': growing(one + two + three),
  'full-4': growing(one + two + three + four),
  returning: {
    state: 'returning',
    stars: 17,
    streak: 0,
    lastDay: TODAY - 4,
    today: TODAY,
    visitorKey: KEY,
    corals: corals(4),
    latest: { title: 'Ask follow-up questions' },
  },
}
