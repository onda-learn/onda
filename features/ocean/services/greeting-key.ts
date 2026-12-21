// Which of Mây's four lines greets the learner (E06-REQ-08.2). `lastDay` and `today` are learning-day
// numbers, so consecutive days differ by 1. `lastDay` is null when nothing was ever learned.
// None of the lines mentions a missed day, a lost streak or a deadline (INV-1).
export type GreetingKey = 'greetingFirst' | 'greetingToday' | 'greetingPlain' | 'greetingBack'

export function greetingKey({ lastDay, today }: { lastDay: number | null; today: number }): GreetingKey {
  if (lastDay === null) return 'greetingFirst'
  const gap = today - lastDay
  if (gap <= 0) return 'greetingToday'
  return gap === 1 ? 'greetingPlain' : 'greetingBack'
}
