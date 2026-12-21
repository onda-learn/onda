import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sceneMarkup } from '@/features/ocean/scenes/scene-markup'
import { SCENE_SVG } from '@/features/ocean/scenes/scene-svg.generated'
import { SCENE_ORDER, SLOTS } from '@/features/ocean/services/islands'

const slotOrder = (svg: string) => [...svg.matchAll(/<g data-slot="(\d+)"/g)].map((m) => Number(m[1]))
const hidden = (svg: string) => [...svg.matchAll(/<g data-slot="(\d+)"[^>]*display="none"/g)].map((m) => Number(m[1]))

describe('scene artwork', () => {
  it.each(SCENE_ORDER)('the generated module matches assets/onda/my-ocean/scenes/%s.svg (run npm run build:scenes)', (name) => {
    expect(SCENE_SVG[name]).toBe(readFileSync(`assets/onda/my-ocean/scenes/${name}.svg`, 'utf8'))
  })

  it.each(SCENE_ORDER)('%s holds the slot count the island rules assume, and three fish', (name) => {
    expect(slotOrder(SCENE_SVG[name]).toSorted((a, b) => a - b)).toEqual(Array.from({ length: SLOTS[name] }, (_, i) => i + 1))
    expect(SCENE_SVG[name].match(/data-fish="/g)).toHaveLength(3)
  })
})

describe('sceneMarkup', () => {
  it.each(SCENE_ORDER)('hides the slots above the filled count by attribute and keeps the paint order (%s)', (name) => {
    const plain = slotOrder(SCENE_SVG[name])
    for (const filled of [0, 1, 5, SLOTS[name]]) {
      const svg = sceneMarkup(name, { filled, uid: 'x' })
      expect(slotOrder(svg)).toEqual(plain)
      expect(hidden(svg).toSorted((a, b) => a - b)).toEqual(Array.from({ length: SLOTS[name] - filled }, (_, i) => filled + i + 1))
    }
  })

  it('leaves the rest of the scene untouched when every slot shows', () => {
    const svg = sceneMarkup('lagoon', { filled: 12, uid: 'x' })
    expect(svg).not.toContain('display="none"')
    expect(svg.match(/data-layer="/g)).toHaveLength(8)
  })

  it('marks only the grown slot and gives each slot its anchor as the transform origin', () => {
    const svg = sceneMarkup('lagoon', { filled: 3, uid: 'x', grownSlot: 3 })
    expect(svg.match(/data-grow/g)).toHaveLength(1)
    expect(svg).toMatch(/<g data-slot="3" data-kind="tube" data-anchor="118 287" data-grow style="transform-origin:118px 287px;--s:3">/)
  })

  it('makes the gradient id unique per instance', () => {
    const a = sceneMarkup('arch', { filled: 1, uid: 'hero' })
    const b = sceneMarkup('arch', { filled: 1, uid: 'island-1' })
    expect(a).toContain('id="sea-arch-hero"')
    expect(a).toContain('url(#sea-arch-hero)')
    expect(b).toContain('id="sea-arch-island-1"')
    expect(a).not.toContain('"sea-arch"')
  })

  it('refuses a uid that could break out of an attribute', () => {
    expect(() => sceneMarkup('arch', { filled: 1, uid: 'a"><script>' })).toThrow()
  })
})
