import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { BACKDROPS } from '@/features/learning/theme-sky'

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const ratio = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
const channel = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const W = 1560
const H = 1680

// Lowest contrast of `text` over the rendered backdrop: the still tile over a flat gradient stop, then the drift tile at four offsets. Every pixel counts.
const lowestRatio = async (
  theme: string,
  sky: (typeof BACKDROPS)[keyof typeof BACKDROPS] & object,
  stop: string,
  text: string,
) => {
  const tile = async (t: { file: string; size: [number, number] }, dx = 0) => {
    const png = await sharp(`assets/onda/journey/${theme}/${t.file}`).resize(t.size[0], t.size[1]).png().toBuffer()
    const rep = await sharp({
      create: { width: W + t.size[0], height: H + t.size[1], channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: png, tile: true }])
      .png()
      .toBuffer()
    return sharp(rep)
      .extract({ left: t.size[0] - dx, top: 0, width: W, height: H })
      .png()
      .toBuffer()
  }
  const still = await tile(sky.still)
  let lowest = Infinity
  for (const k of [0, 1, 2, 3]) {
    const drift = await tile(sky.drift, (sky.drift.size[0] / 4) * k)
    const { data } = await sharp({ create: { width: W, height: H, channels: 3, background: stop } })
      .composite([{ input: still }, { input: drift }])
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const t = light(text)
    for (let i = 0; i < data.length; i += 3) {
      const l = 0.2126 * channel(data[i]!) + 0.7152 * channel(data[i + 1]!) + 0.0722 * channel(data[i + 2]!)
      lowest = Math.min(lowest, (t + 0.05) / (l + 0.05))
    }
  }
  return lowest
}
const ACCENT = { islands: '#79f3ed', mountains: '#ffd38a' }

describe('course map sky (E05-REQ-09)', () => {
  for (const [theme, sky] of Object.entries(BACKDROPS)) {
    it(`${theme}: white text and the accent stay AA on every gradient stop`, () => {
      for (const [, color] of sky.stops) {
        expect(ratio('#ffffff', color)).toBeGreaterThanOrEqual(4.5)
        expect(ratio(ACCENT[theme as keyof typeof ACCENT], color)).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`${theme}: white text and the accent stay AA on every pixel of the drawn layers`, async () => {
      const accent = ACCENT[theme as keyof typeof ACCENT]
      for (const [, stop] of sky.stops) {
        const ratios = await Promise.all(['#ffffff', accent].map((text) => lowestRatio(theme, sky, stop, text)))
        if (process.env.SKY_REPORT) console.log(theme, stop, ratios.map((r) => r.toFixed(2)).join(' '))
        for (const r of ratios) expect(r).toBeGreaterThanOrEqual(4.5)
      }
    }, 120_000)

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
