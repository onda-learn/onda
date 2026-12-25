import type { Rewards } from '@/features/ocean/services/derive-ocean'

// `complete` is a repeat that earned nothing.
export const rewards: Record<'complete' | 'daily-and-lesson' | 'lesson-only' | 'streak-bonus', Rewards> = {
  complete: { daily: 0, lesson: 0, bonus: null },
  'daily-and-lesson': { daily: 1, lesson: 3, bonus: null },
  'lesson-only': { daily: 0, lesson: 3, bonus: null },
  'streak-bonus': { daily: 1, lesson: 3, bonus: { stars: 10, days: 7 } },
}
