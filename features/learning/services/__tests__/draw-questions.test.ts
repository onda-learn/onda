import { describe, expect, it } from 'vitest'
import { drawQuestions } from '@/features/learning/services/draw-questions'

const choices = ['w', 'x', 'y', 'z'].map((id) => ({ id }))
const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id, choices }))
const ids = (count: number, draw: string) => drawQuestions(pool, count, draw).map((q) => q.id)

describe('drawQuestions', () => {
  it('repeats the same questions in the same order for one draw', () => {
    expect(ids(3, 'x')).toEqual(ids(3, 'x'))
    expect(drawQuestions([...pool].reverse(), 3, 'x').map((q) => q.id)).toEqual(ids(3, 'x'))
  })

  it('gives as many as asked, each once, and all of a smaller pool', () => {
    expect(new Set(ids(3, 'x')).size).toBe(3)
    expect(ids(9, 'x').toSorted()).toEqual(['a', 'b', 'c', 'd'])
    expect(drawQuestions([], 2, 'x')).toEqual([])
  })

  it('reaches every question first over many draws', () => {
    expect(new Set(Array.from({ length: 200 }, (_, i) => ids(1, `draw ${i}`)[0])).size).toBe(4)
  })

  it('shuffles the choices of each question, the same way for one draw', () => {
    const order = (draw: string) => drawQuestions(pool, 1, draw)[0]!.choices.map((c) => c.id)
    expect(order('x')).toEqual(order('x'))
    expect(order('x').toSorted()).toEqual(['w', 'x', 'y', 'z'])
    expect(new Set(Array.from({ length: 200 }, (_, i) => order(`draw ${i}`)[0])).size).toBe(4)
  })
})
