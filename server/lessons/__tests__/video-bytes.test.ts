import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isMp4, MP4_HEAD_BYTES } from '../video-bytes.ts'

// A `ftyp` box with one major brand.
const head = (brand: string, type = 'ftyp') => new TextEncoder().encode(`\0\0\0\x1c${type}${brand}`)

describe('the first bytes of a video', () => {
  it.each(['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash', 'MSNV'])(
    'accepts the brand %s',
    (brand) => expect(isMp4(head(brand))).toBe(true),
  )

  it.each(['qt  ', 'heic', 'mif1', 'M4A ', 'M4B ', 'avif', 'ISOM'])('refuses the brand %s', (brand) =>
    expect(isMp4(head(brand))).toBe(false),
  )

  it('refuses another box, text, and a file too short to say', () => {
    expect(isMp4(head('isom', 'moov'))).toBe(false)
    expect(isMp4(new TextEncoder().encode('This is only text.'))).toBe(false)
    expect(isMp4(head('isom').subarray(0, MP4_HEAD_BYTES - 1))).toBe(false)
    expect(isMp4(new Uint8Array())).toBe(false)
  })

  it('accepts a real file from its first bytes', () => {
    const file = readFileSync(new URL('../../../supabase/seed-data/sample-video.mp4', import.meta.url))
    expect(isMp4(file.subarray(0, MP4_HEAD_BYTES))).toBe(true)
  })
})
