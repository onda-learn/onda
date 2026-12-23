import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderSceneModule } from '@/scripts/scene-svg-builder'
import { sceneMarkup } from '@/features/ocean/scenes/scene-markup'
import { SCENE_SVG } from '@/features/ocean/scenes/scene-svg.generated'
import { SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'

const slotOrder = (svg: string) => [...svg.matchAll(/<g data-slot="(\d+)"/g)].map((m) => Number(m[1]))
const hidden = (svg: string) => [...svg.matchAll(/<g data-slot="(\d+)"[^>]*display="none"/g)].map((m) => Number(m[1]))
const ids = (svg: string) => [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!)
const refs = (svg: string) => [...svg.matchAll(/ href="#([^"]+)"|url\(#([^)]+)\)/g)].map((m) => (m[1] ?? m[2])!)

describe('scene artwork', () => {
  it('the generated module matches the compositions and pieces (run npm run build:scenes)', () => {
    expect(renderSceneModule()).toBe(readFileSync('features/ocean/scenes/scene-svg.generated.ts', 'utf8'))
  })

  it.each(SCENE_ORDER)('%s holds the slot count the island rules assume, in order, and every layer', (name) => {
    expect(
      slotOrder(sceneMarkup(name, { filled: SLOTS[name], uid: 'x', seed: 's' })).toSorted((a, b) => a - b),
    ).toEqual(Array.from({ length: SLOTS[name] }, (_, i) => i + 1))
    expect([...SCENE_SVG[name].matchAll(/data-layer="(\w+)"/g)].map((m) => m[1])).toEqual([
      'sea',
      'rays',
      'distance',
      'particles',
      'island',
      'reef',
      'bubbles',
    ])
  })

  it.each(SCENE_ORDER)('%s has no id twice, and every reference points at an id in the scene', (name) => {
    const own = ids(SCENE_SVG[name])
    expect(new Set(own).size).toBe(own.length)
    for (const ref of refs(SCENE_SVG[name])) expect(own).toContain(ref)
  })
})

describe('sceneMarkup', () => {
  it.each(SCENE_ORDER)('hides the slots above the filled count by attribute and keeps the paint order (%s)', (name) => {
    const plain = slotOrder(sceneMarkup(name, { filled: SLOTS[name], uid: 'x', seed: 's' }))
    for (const filled of [0, 1, 5, SLOTS[name]]) {
      const svg = sceneMarkup(name, { filled, uid: 'x', seed: 's' })
      expect(slotOrder(svg)).toEqual(plain)
      expect(hidden(svg).toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: SLOTS[name] - filled }, (_, i) => filled + i + 1),
      )
    }
  })

  it('leaves the rest of the scene untouched when every slot shows', () => {
    const svg = sceneMarkup('turtle-bay', { filled: SLOTS['turtle-bay'], uid: 'x', seed: 's' })
    expect(svg).not.toContain('display="none"')
    expect(svg.match(/data-layer="/g)).toHaveLength(7)
  })

  it('marks only the grown slot', () => {
    const svg = sceneMarkup('peach-cove', { filled: 3, uid: 'x', seed: 's', grownSlot: 3 })
    expect(svg.match(/data-grow/g)).toHaveLength(1)
    expect(svg).toMatch(/<g data-slot="3" data-grow data-kind="\w+" data-piece="[\w-]+" data-anchor="\d+ \d+"/)
  })

  it.each(SCENE_ORDER)(
    'shares no id between two copies of %s on one page, and each copy still resolves its own references',
    (name) => {
      const a = sceneMarkup(name, { filled: SLOTS[name], uid: 'hero', seed: 's' })
      const b = sceneMarkup(name, { filled: SLOTS[name], uid: 'island-1', seed: 's' })
      const all = [...ids(a), ...ids(b)]
      expect(all.length).toBeGreaterThan(2)
      expect(new Set(all).size).toBe(all.length)
      for (const [svg, uid] of [
        [a, 'hero'],
        [b, 'island-1'],
      ] as const) {
        for (const ref of refs(svg)) expect(ids(svg)).toContain(ref)
        expect(ids(svg).every((id) => id.endsWith(`-${uid}`))).toBe(true)
      }
    },
  )

  it('refuses a uid that could break out of an attribute', () => {
    expect(() => sceneMarkup('peach-cove', { filled: 1, uid: 'a"><script>', seed: 's' })).toThrow()
  })
})
