import { describe, expect, it } from 'vitest'
import { defaultLocale } from '../default-locale'

describe('defaultLocale', () => {
  it('takes a supported language, and Vietnamese otherwise', () => {
    expect(defaultLocale('en')).toBe('en')
    expect(defaultLocale('vi')).toBe('vi')
    expect(defaultLocale(undefined)).toBe('vi')
    expect(defaultLocale('fr')).toBe('vi')
  })
})
