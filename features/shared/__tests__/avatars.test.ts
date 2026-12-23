import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { avatarIds, initialOf } from '@/features/shared/avatars'

describe('avatars', () => {
  it('lists the eight portraits that assets/onda/avatars holds and public/avatars serves (E08-REQ-24.1)', () => {
    const files = (dir: string) =>
      readdirSync(dir)
        .map((f) => f.replace('.svg', ''))
        .sort()
    expect([...avatarIds].sort()).toEqual(files('assets/onda/avatars'))
    expect(files('public/avatars')).toEqual(files('assets/onda/avatars'))
  })

  it('takes the first letter of the display name, in capitals (E08-REQ-24.3)', () => {
    expect(initialOf('lan')).toBe('L')
    expect(initialOf('  Mai ')).toBe('M')
    expect(initialOf('Đào')).toBe('Đ')
    expect(initialOf('')).toBe('')
  })
})
