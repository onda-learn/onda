import { describe, expect, it } from 'vitest'
import { organizationTimeZone } from '@/server/settings/time-zone'

describe('organizationTimeZone (E06-REQ-01.2)', () => {
  it('defaults to UTC when the setting is missing or empty', () => {
    expect(organizationTimeZone(undefined)).toBe('UTC')
    expect(organizationTimeZone('')).toBe('UTC')
  })

  it('accepts an IANA name', () => {
    expect(organizationTimeZone('Asia/Ho_Chi_Minh')).toBe('Asia/Ho_Chi_Minh')
  })

  it('fails with a clear message on an invalid name, never falling back', () => {
    expect(() => organizationTimeZone('Mars/Olympus')).toThrow(/ONDA_TIME_ZONE.*Mars\/Olympus/)
  })
})
