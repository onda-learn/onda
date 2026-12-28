import { describe, expect, it } from 'vitest'
import { visitCountFrom } from '@/features/learning/visit-count'

describe("the number of questions from a visit's link (ADR-0050)", () => {
  it('reads a valid number', () => {
    expect(visitCountFrom('1', 4)).toBe(1)
    expect(visitCountFrom('20', 4)).toBe(20)
  })

  it.each([undefined, '', '0', '21', '1.5', '-1', '1e1', 'two', ['2', '2']])(
    'uses the present number for %j',
    (value) => {
      expect(visitCountFrom(value, 4)).toBe(4)
    },
  )
})
