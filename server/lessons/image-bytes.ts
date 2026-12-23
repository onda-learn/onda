// A slide image is a PNG, JPEG or WebP file of at most 5 MiB (ADR-0036 decision 8). The type comes from the first bytes,
// never from a name or a declared type.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const imageTypes = ['image/png', 'image/jpeg', 'image/webp'] as const
export type ImageType = (typeof imageTypes)[number]

const startsWith = (bytes: Uint8Array, at: number, text: number[]) => text.every((b, i) => bytes[at + i] === b)

export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (startsWith(bytes, 0, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  // "RIFF", four size bytes, "WEBP".
  if (startsWith(bytes, 0, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, 8, [0x57, 0x45, 0x42, 0x50]))
    return 'image/webp'
  return null
}

// The bytes the server may store: a known type, not empty, within the limit.
export const isStorableImage = (bytes: Uint8Array) =>
  bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES && detectImageType(bytes) !== null
