import { describe, expect, it } from 'vitest'
import { signInMethod } from '@/server/settings/sign-in-method'

describe('signInMethod', () => {
  it('is the password unless the installation asks for a code', () => {
    expect(signInMethod(undefined)).toBe('password')
    expect(signInMethod('')).toBe('password')
    expect(signInMethod('password')).toBe('password')
    expect(signInMethod('otp')).toBe('otp')
  })

  it('fails on any other value, never falling back', () => {
    expect(() => signInMethod('magic')).toThrow(/ONDA_SIGN_IN.*magic/)
  })
})
