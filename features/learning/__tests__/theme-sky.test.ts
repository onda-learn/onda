import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BACKDROPS } from '@/features/learning/theme-sky'

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const ratio = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
const ACCENT = { islands: '#79f3ed', mountains: '#ffd38a' }

describe('course map sky (E05-REQ-09)', () => {
  for (const [theme, sky] of Object.entries(BACKDROPS)) {
    it(`${theme}: white text and the accent stay AA on every gradient stop`, () => {
      for (const [, color] of sky.stops) {
        expect(ratio('#ffffff', color)).toBeGreaterThanOrEqual(4.5)
        expect(ratio(ACCENT[theme as keyof typeof ACCENT], color)).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`${theme}: both tiles exist in assets and public, are small, and match their declared size`, () => {
      let bytes = 0
      for (const tile of [sky.still, sky.drift]) {
        const svg = readFileSync(`assets/onda/journey/${theme}/${tile.file}`, 'utf8')
        expect(readFileSync(`public/journey/${theme}/${tile.file}`, 'utf8')).toBe(svg)
        expect(svg).toContain(`viewBox="0 0 ${tile.size.join(' ')}"`)
        bytes += svg.length
      }
      expect(bytes).toBeLessThan(15_000)
    })
  }
})
