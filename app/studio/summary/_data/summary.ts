import type { SummaryData } from '@/features/learning/components/lesson-summary'
import type { Rewards } from '@/features/ocean/services/derive-ocean'

export const summary: SummaryData = {
  headline: 'You let the other person tell the story!',
  body: 'In your next conversation, try one open question, then wait a few seconds and listen.',
}

// `complete` is a repeat that earned nothing.
export const rewards: Record<'complete' | 'daily-and-lesson' | 'lesson-only' | 'streak-bonus', Rewards> = {
  complete: { daily: 0, lesson: 0, bonus: null },
  'daily-and-lesson': { daily: 1, lesson: 3, bonus: null },
  'lesson-only': { daily: 0, lesson: 3, bonus: null },
  'streak-bonus': { daily: 1, lesson: 3, bonus: { stars: 10, days: 7 } },
}
