import { describe, expect, it } from 'vitest'
import { drawQuizzes } from '@/features/learning/services/draw-quizzes'

const lessons = [
  { id: 'a', quizzes: ['a1', 'a2', 'a3'] },
  { id: 'empty', quizzes: [] },
  { id: 'b', quizzes: ['b1'] },
]

describe('drawQuizzes', () => {
  it('gives the same quizzes for the same draw', () => {
    const draw = crypto.randomUUID()
    expect(drawQuizzes(lessons, draw)).toEqual(drawQuizzes(lessons, draw))
  })

  it('gives one quiz per lesson in lesson order and skips a lesson with none', () => {
    const [first, second, ...rest] = drawQuizzes(lessons, crypto.randomUUID())
    expect(first).toMatch(/^a/)
    expect(second).toBe('b1')
    expect(rest).toEqual([])
  })

  it('reaches every quiz of a lesson over many draws', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => drawQuizzes(lessons, `draw-${i}`)[0]))
    expect([...seen].sort()).toEqual(['a1', 'a2', 'a3'])
  })
})
