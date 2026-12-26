// An MP4 opens with a `ftyp` box whose major brand names the flavour. Only brands that a phone plays pass, so
// QuickTime, HEIC and audio-only files do not, whatever their name says.
export const MP4_HEAD_BYTES = 12
const brands = new Set(['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash', 'MSNV'])

const text = (bytes: Uint8Array, from: number) => String.fromCharCode(...bytes.subarray(from, from + 4))

export const isMp4 = (start: Uint8Array) =>
  start.length >= MP4_HEAD_BYTES && text(start, 4) === 'ftyp' && brands.has(text(start, 8))
