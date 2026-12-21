import type { Coral, OceanView } from '@/features/ocean/services/build-ocean-view'

const corals = (n: number): Coral[] => Array.from({ length: n }, (_, i) => ({ lessonId: `lesson-${i}` }))

// Learning-day numbers: today is day 100.
export const TODAY = 100

export const oceans: Record<'empty' | 'small' | 'second' | 'large' | 'returning', OceanView> = {
  empty: { state: 'empty', stars: 0, streak: 0, lastDay: null, today: TODAY, corals: [], latest: null },
  small: { state: 'growing', stars: 17, streak: 3, lastDay: TODAY, today: TODAY, corals: corals(4), latest: { title: 'Ask follow-up questions' } },
  // The first island is full and the second holds three: home shows the second, My Ocean shows both.
  second: { state: 'growing', stars: 90, streak: 9, lastDay: TODAY, today: TODAY, corals: corals(15), latest: { title: 'Ask follow-up questions' } },
  // Forty lessons: the three islands are full and the cycle starts again.
  large: { state: 'growing', stars: 604, streak: 21, lastDay: TODAY, today: TODAY, corals: corals(40), latest: { title: 'Ask follow-up questions' } },
  returning: { state: 'returning', stars: 17, streak: 0, lastDay: TODAY - 4, today: TODAY, corals: corals(4), latest: { title: 'Ask follow-up questions' } },
}
