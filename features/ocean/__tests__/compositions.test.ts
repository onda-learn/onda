import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { kindOf, readCompositions, slugOf } from '@/scripts/scene-svg-builder'

// The four reef compositions in `assets/onda/my-ocean/compositions.js`: what is there from the start, and the order the rest grows in.
const scenes = readCompositions().map(([name, , , , , items]) => ({
  slug: slugOf(name),
  items: items.map(([file, , , , slot]) => ({ file, kind: kindOf(file), slot })),
}))
const SIGNATURE: Record<string, string[]> = {
  'turtle-bay': ['turtle'],
  'moonlit-passage': ['ray'],
  'peach-cove': ['octopus'],
  'mint-gardens': ['turtle'],
}

describe('reef compositions', () => {
  it('are the four scenes, in order', () => {
    expect(scenes.map((s) => s.slug)).toEqual(['turtle-bay', 'moonlit-passage', 'peach-cove', 'mint-gardens'])
  })

  it('are the source pack.html draws from', () => {
    expect(readFileSync('assets/onda/my-ocean/pack.html', 'utf8')).toContain('<script src="compositions.js"></script>')
  })

  describe.each(scenes)('$slug', ({ slug, items }) => {
    const grown = items.filter((i) => i.slot !== undefined).toSorted((a, b) => a.slot! - b.slot!)
    const fixed = items.filter((i) => i.slot === undefined)

    it('has rocks, pebbles and two fish from the start, and everything else grows, one piece per slot', () => {
      expect(fixed.filter((i) => i.kind === 'fish')).toHaveLength(2)
      expect(fixed.filter((i) => i.kind !== 'fish').every((i) => i.kind === 'rock' || i.file === 'pebbles')).toBe(true)
      expect(grown.every((i) => i.kind !== 'rock' && i.file !== 'pebbles')).toBe(true)
      expect(grown.map((i) => i.slot)).toEqual(Array.from({ length: grown.length }, (_, i) => i + 1))
    })

    it('opens with a coral, then brings a fish or sea friend every few lessons, never in a long gap', () => {
      expect(grown[0]!.kind).toBe('coral')
      const arrivals = grown.flatMap((i, k) => (i.kind === 'fish' || i.kind === 'friend' ? [k + 1] : []))
      expect(arrivals[0]).toBeGreaterThanOrEqual(4)
      expect(arrivals[0]).toBeLessThanOrEqual(5)
      const marks = [0, ...arrivals, grown.length + 1]
      for (let k = 1; k < marks.length; k++) expect(marks[k]! - marks[k - 1]!, `${arrivals}`).toBeLessThanOrEqual(7)
    })

    it("brings the scene's signature friend around the middle: never first, never last", () => {
      const at = grown.findIndex((i) => SIGNATURE[slug]!.includes(i.file)) + 1
      expect(at).toBeGreaterThan(1)
      expect(at).toBeLessThan(grown.length)
      expect(at / grown.length).toBeGreaterThanOrEqual(0.35)
      expect(at / grown.length).toBeLessThanOrEqual(0.65)
    })
  })
})
