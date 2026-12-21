import { describe, expect, it } from 'vitest'
import { greetingKey } from '@/features/ocean/services/greeting-key'

// E06-REQ-08.2: day numbers, so consecutive days differ by 1.
describe('greetingKey', () => {
  const today = 100

  it('names the first-learning line when nothing was ever learned', () => {
    expect(greetingKey({ lastDay: null, today })).toBe('greetingFirst')
  })

  it('names the learned-today line when the last learning day is today', () => {
    expect(greetingKey({ lastDay: 100, today })).toBe('greetingToday')
  })

  it('names the plain welcome when the last learning day is yesterday', () => {
    expect(greetingKey({ lastDay: 99, today })).toBe('greetingPlain')
  })

  it('names the welcome-back line from two days without learning on', () => {
    expect(greetingKey({ lastDay: 98, today })).toBe('greetingBack')
    expect(greetingKey({ lastDay: 10, today })).toBe('greetingBack')
  })
})
