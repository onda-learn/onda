import { describe, expect, it } from 'vitest'
import { detectImageType, isStorableImage, MAX_IMAGE_BYTES } from '../image-bytes.ts'

const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]
const jpeg = [0xff, 0xd8, 0xff, 0xe0, 0, 0]
const webp = [0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]
const text = Array.from(new TextEncoder().encode('not an image, just words'))

describe('the type of the bytes (E11-REQ-61, E11-REQ-66)', () => {
  it('names PNG, JPEG and WebP by their first bytes', () => {
    expect([png, jpeg, webp].map((b) => detectImageType(Uint8Array.from(b)))).toEqual([
      'image/png',
      'image/jpeg',
      'image/webp',
    ])
  })

  it('refuses text, a RIFF file that is not WebP, a truncated header and nothing', () => {
    const wave = [0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]
    for (const b of [text, wave, png.slice(0, 4), []]) expect(detectImageType(Uint8Array.from(b))).toBeNull()
  })

  it('stores nothing empty, nothing over 5 MiB and nothing of another type', () => {
    expect(isStorableImage(Uint8Array.from(png))).toBe(true)
    expect(isStorableImage(new Uint8Array(0))).toBe(false)
    expect(isStorableImage(Uint8Array.from(text))).toBe(false)
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1)
    big.set(png)
    expect(isStorableImage(big)).toBe(false)
    expect(isStorableImage(big.subarray(0, MAX_IMAGE_BYTES))).toBe(true)
  })
})
