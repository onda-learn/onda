import { describe, expect, it } from 'vitest'
import en from '@/messages/en.json'
import vi from '@/messages/vi.json'
import { diffMessageKeys } from '@/server/i18n/message-keys'

describe('message files', () => {
  it('hold the same keys in en and vi', () => {
    expect(diffMessageKeys(en, vi)).toEqual([])
  })
})
