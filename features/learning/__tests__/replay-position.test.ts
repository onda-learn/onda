import { describe, expect, it } from 'vitest'
import { replayPositionOf } from '@/features/learning/services/replay-position'

const steps = [
  { kind: 'video', position: 1 },
  { kind: 'quiz', position: 2 },
  { kind: 'video', position: 3 },
  { kind: 'quiz', position: 4 },
]

// E09-REQ-21: after a wrong answer, the link goes to the Video before that Quiz.
describe('replayPositionOf', () => {
  it('takes the nearest Video before the Quiz', () => {
    expect(replayPositionOf(steps, 2)).toBe(1)
    expect(replayPositionOf(steps, 4)).toBe(3)
  })
  it('takes Slides as a step to replay', () => {
    expect(
      replayPositionOf(
        [
          { kind: 'slides', position: 1 },
          { kind: 'quiz', position: 2 },
        ],
        2,
      ),
    ).toBe(1)
    expect(
      replayPositionOf(
        [
          { kind: 'video', position: 1 },
          { kind: 'slides', position: 2 },
          { kind: 'quiz', position: 3 },
        ],
        3,
      ),
    ).toBe(2)
  })
  it('falls back to the first step when no Video comes before', () => {
    expect(replayPositionOf([{ kind: 'quiz', position: 1 }], 1)).toBe(1)
  })
})
