import { describe, expect, it } from 'vitest'
import { islandsFor, SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `l${i}`)
const [first, second, third, fourth] = SCENE_ORDER

describe('islandsFor', () => {
  it('has the four scenes in the order Turtle Bay, Moonlit Passage, Peach Cove, Mint Gardens', () => {
    expect(SCENE_ORDER).toEqual(['turtle-bay', 'moonlit-passage', 'peach-cove', 'mint-gardens'])
  })

  it('gives a learner with no piece one empty first island', () => {
    expect(islandsFor([])).toEqual([{ number: 1, scene: first, filled: 0, grownSlot: null }])
  })

  it('puts piece k in slot k of the first island', () => {
    expect(islandsFor(ids(1), 'l0')).toEqual([{ number: 1, scene: first, filled: 1, grownSlot: 1 }])
    expect(islandsFor(ids(7), 'l6')[0]).toMatchObject({ filled: 7, grownSlot: 7 })
  })

  it('keeps a full island as the one being built until the next piece opens another', () => {
    const full = SLOTS[first]
    expect(islandsFor(ids(full)).map((i) => [i.scene, i.filled])).toEqual([[first, full]])
    expect(islandsFor(ids(full + 1), `l${full}`).map((i) => [i.scene, i.filled, i.grownSlot])).toEqual([
      [first, full, null],
      [second, 1, 1],
    ])
  })

  it('fills the four scenes in order, then repeats the cycle', () => {
    const cycle = SCENE_ORDER.reduce((sum, s) => sum + SLOTS[s], 0)
    const islands = islandsFor(ids(cycle + 2))
    expect(islands.map((i) => [i.number, i.scene, i.filled])).toEqual([
      [1, first, SLOTS[first]],
      [2, second, SLOTS[second]],
      [3, third, SLOTS[third]],
      [4, fourth, SLOTS[fourth]],
      [5, first, 2],
    ])
  })

  it('marks the grown piece only on the island being built', () => {
    const full = SLOTS[first]
    expect(islandsFor(ids(full + 2), 'l3').every((i) => i.grownSlot === null)).toBe(true)
    expect(islandsFor(ids(full + 2), 'nobody').every((i) => i.grownSlot === null)).toBe(true)
    expect(islandsFor(ids(full + 2), `l${full + 1}`).at(-1)?.grownSlot).toBe(2)
  })
})
