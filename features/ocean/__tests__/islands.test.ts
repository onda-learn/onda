import { describe, expect, it } from 'vitest'
import { islandsFor, SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `l${i}`)

describe('islandsFor', () => {
  it('gives a learner with no coral one empty lagoon', () => {
    expect(islandsFor([])).toEqual([{ number: 1, scene: 'lagoon', filled: 0, grownSlot: null }])
  })

  it('puts coral k in slot k of the first island', () => {
    expect(islandsFor(ids(1), 'l0')).toEqual([{ number: 1, scene: 'lagoon', filled: 1, grownSlot: 1 }])
    expect(islandsFor(ids(7), 'l6')[0]).toMatchObject({ filled: 7, grownSlot: 7 })
  })

  it('keeps a full island as the one being built until the next coral opens another', () => {
    expect(islandsFor(ids(12)).map((i) => [i.scene, i.filled])).toEqual([['lagoon', 12]])
    expect(islandsFor(ids(13), 'l12').map((i) => [i.scene, i.filled, i.grownSlot])).toEqual([
      ['lagoon', 12, null],
      ['arch', 1, 1],
    ])
  })

  it('fills lagoon, arch and peaks, then repeats the cycle', () => {
    const cycle = SCENE_ORDER.reduce((sum, s) => sum + SLOTS[s], 0)
    expect(cycle).toBe(38)
    const islands = islandsFor(ids(40))
    expect(islands.map((i) => [i.number, i.scene, i.filled])).toEqual([
      [1, 'lagoon', 12],
      [2, 'arch', 13],
      [3, 'peaks', 13],
      [4, 'lagoon', 2],
    ])
  })

  it('marks the grown coral only on the island being built', () => {
    expect(islandsFor(ids(14), 'l3').every((i) => i.grownSlot === null)).toBe(true)
    expect(islandsFor(ids(14), 'nobody').every((i) => i.grownSlot === null)).toBe(true)
    expect(islandsFor(ids(14), 'l13').at(-1)?.grownSlot).toBe(2)
  })
})
