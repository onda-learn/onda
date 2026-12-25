import { describe, expect, it } from 'vitest'
import { resolveLocale } from '@/server/i18n/resolve-locale'

describe('resolveLocale', () => {
  it('uses the saved choice before the browser language', () => {
    expect(resolveLocale('vi', null, 'en-US,en;q=0.9', 'en')).toBe('vi')
    expect(resolveLocale('en', null, 'vi', 'vi')).toBe('en')
  })

  it('ignores a saved choice that Onda does not support', () => {
    expect(resolveLocale('fr', null, 'en', 'vi')).toBe('en')
  })

  it('uses the browser language when nothing is saved', () => {
    expect(resolveLocale(null, null, 'en-US,en;q=0.9', 'vi')).toBe('en')
    expect(resolveLocale(null, null, 'vi', 'en')).toBe('vi')
  })

  it('uses the visitor cookie before the browser language', () => {
    expect(resolveLocale(null, 'vi', 'en-US,en;q=0.9', 'en')).toBe('vi')
  })

  it('uses the saved choice before the visitor cookie', () => {
    expect(resolveLocale('en', 'vi', 'vi', 'vi')).toBe('en')
  })

  it('ignores a cookie that Onda does not support', () => {
    expect(resolveLocale(null, 'fr', 'en', 'vi')).toBe('en')
  })

  it('honours q-values', () => {
    expect(resolveLocale(null, null, 'fr;q=0.9,vi;q=0.8,en;q=0.1', 'en')).toBe('vi')
  })

  it('falls back to the installation default', () => {
    expect(resolveLocale(null, null, 'fr,de', 'en')).toBe('en')
    expect(resolveLocale(null, null, null, 'vi')).toBe('vi')
  })

  it('falls back to vi when the default is unset or invalid', () => {
    expect(resolveLocale(null, null, null, undefined)).toBe('vi')
    expect(resolveLocale(null, null, null, 'xx')).toBe('vi')
  })
})
