import type { Coral, OceanView } from '@/features/ocean/services/build-ocean-view'

const art = ['coral-1', 'branch', 'plate', 'coral-3', 'fan', 'tube', 'coral-2', 'kelp', 'coral-4']
const corals = (n: number): Coral[] => Array.from({ length: n }, (_, i) => ({ lessonId: `lesson-${i}`, art: `/my-ocean/${art[i % art.length]}.svg` }))

// Learning-day numbers: today is day 100.
export const TODAY = 100

export const oceans: Record<'empty' | 'small' | 'large' | 'returning', OceanView> = {
  empty: { state: 'empty', stars: 0, streak: 0, lastDay: null, today: TODAY, corals: [], latest: null },
  small: { state: 'growing', stars: 17, streak: 3, lastDay: TODAY, today: TODAY, corals: corals(4), latest: { title: 'Ask follow-up questions' } },
  // A hundred and twenty lessons: the layout stays readable and nothing is hidden.
  large: { state: 'growing', stars: 604, streak: 21, lastDay: TODAY, today: TODAY, corals: corals(120), latest: { title: 'Ask follow-up questions' } },
  returning: { state: 'returning', stars: 17, streak: 0, lastDay: TODAY - 4, today: TODAY, corals: corals(4), latest: { title: 'Ask follow-up questions' } },
}
