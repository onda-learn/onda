import { describe, expect, it } from 'vitest'
import { joinBatches } from '../run-stream.ts'

const batch = (attempt: number, seq: number, text: string) => ({ attempt, seq, text })

describe('joining batches', () => {
  it('puts batches in order, whatever order they arrive in', () => {
    expect(joinBatches([batch(0, 1, 'b'), batch(0, 0, 'a'), batch(0, 2, 'c')])).toBe('abc')
  })

  it('counts a repeated batch once', () => {
    expect(joinBatches([batch(0, 0, 'a'), batch(0, 1, 'b'), batch(0, 1, 'b'), batch(0, 0, 'a')])).toBe('ab')
  })

  it('stops at a gap rather than skipping text', () => {
    expect(joinBatches([batch(0, 0, 'a'), batch(0, 2, 'c')])).toBe('a')
  })

  it('keeps the text of the latest attempt only', () => {
    expect(joinBatches([batch(0, 0, 'old '), batch(0, 1, 'text'), batch(1, 0, 'new')])).toBe('new')
  })

  it('is empty before the first batch', () => {
    expect(joinBatches([])).toBe('')
  })
})
