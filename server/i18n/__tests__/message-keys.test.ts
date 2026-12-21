import { describe, expect, it } from 'vitest'
import { diffMessageKeys } from '@/server/i18n/message-keys'

describe('diffMessageKeys', () => {
  it('returns nothing when the key sets match', () => {
    expect(diffMessageKeys({ a: { b: 'x' } }, { a: { b: 'y' } })).toEqual([])
  })

  it('names a key present in en only', () => {
    expect(diffMessageKeys({ a: { b: 'x', c: 'z' } }, { a: { b: 'y' } })).toEqual(['a.c is missing in vi'])
  })

  it('names a key present in vi only', () => {
    expect(diffMessageKeys({ a: 'x' }, { a: 'y', d: 'w' })).toEqual(['d is missing in en'])
  })
})
