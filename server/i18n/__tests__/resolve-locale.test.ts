import { describe, expect, it } from 'vitest'
import { resolveLocale } from '@/server/i18n/resolve-locale'

describe('resolveLocale', () => {
  it('uses the browser language first', () => {
    expect(resolveLocale('en-US,en;q=0.9', 'vi')).toBe('en')
    expect(resolveLocale('vi', 'en')).toBe('vi')
  })

  it('honours q-values', () => {
    expect(resolveLocale('fr;q=0.9,vi;q=0.8,en;q=0.1', 'en')).toBe('vi')
  })

  it('falls back to the installation default', () => {
    expect(resolveLocale('fr,de', 'en')).toBe('en')
    expect(resolveLocale(null, 'vi')).toBe('vi')
  })

  it('falls back to vi when the default is unset or invalid', () => {
    expect(resolveLocale(null, undefined)).toBe('vi')
    expect(resolveLocale(null, 'xx')).toBe('vi')
  })
})
