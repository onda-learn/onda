import { describe, expect, it } from 'vitest'
import {
  PASSWORD_MIN,
  avatarSchema,
  emailLinkSchema,
  firstRunField,
  firstRunSchema,
  localeSchema,
  namesSchema,
  nameSchema,
  passwordSchema,
  passwordsMatch,
  codeRequestSchema,
  codeSchema,
  signInSchema,
} from '@/features/access/schemas'

describe('access schemas', () => {
  it('accepts a display name of 1 to 80 characters and trims it', () => {
    expect(
      firstRunSchema.parse({ displayName: '  Lan  ', password: 'long-enough-1', confirmPassword: 'long-enough-1' })
        .displayName,
    ).toBe('Lan')
    expect(
      firstRunSchema.safeParse({
        displayName: 'a'.repeat(80),
        password: 'long-enough-1',
        confirmPassword: 'long-enough-1',
      }).success,
    ).toBe(true)
  })

  it('refuses a blank display name or one over 80 characters (E08-REQ-13.2)', () => {
    expect(
      firstRunSchema.safeParse({ displayName: '   ', password: 'long-enough-1', confirmPassword: 'long-enough-1' })
        .success,
    ).toBe(false)
    expect(
      firstRunSchema.safeParse({
        displayName: 'a'.repeat(81),
        password: 'long-enough-1',
        confirmPassword: 'long-enough-1',
      }).success,
    ).toBe(false)
  })

  it('refuses a short password', () => {
    expect(firstRunSchema.safeParse({ displayName: 'Lan', password: 'short', confirmPassword: 'short' }).success).toBe(
      false,
    )
  })

  it('exports the minimum password length the schema enforces', () => {
    expect(
      firstRunSchema.safeParse({
        displayName: 'Lan',
        password: 'a'.repeat(PASSWORD_MIN),
        confirmPassword: 'a'.repeat(PASSWORD_MIN),
      }).success,
    ).toBe(true)
    expect(
      firstRunSchema.safeParse({
        displayName: 'Lan',
        password: 'a'.repeat(PASSWORD_MIN - 1),
        confirmPassword: 'a'.repeat(PASSWORD_MIN - 1),
      }).success,
    ).toBe(false)
  })

  it('names the field that fails first-run validation', () => {
    expect(firstRunField({ displayName: '', password: 'long-enough-1', confirmPassword: 'long-enough-1' })).toBe(
      'displayName',
    )
    expect(firstRunField({ displayName: 'a'.repeat(81), password: 'short', confirmPassword: 'short' })).toBe(
      'displayName',
    )
    expect(firstRunField({ displayName: 'Lan', password: 'short', confirmPassword: 'short' })).toBe('password')
  })

  it('first run takes an optional nickname and one of the eight avatars', () => {
    const base = { displayName: 'Lan', password: 'long-enough-1', confirmPassword: 'long-enough-1' }
    expect(firstRunSchema.parse(base)).toEqual({ displayName: 'Lan', password: 'long-enough-1' })
    expect(firstRunSchema.parse({ ...base, nickname: ' ', avatar: 'otter' })).toEqual({
      displayName: 'Lan',
      password: 'long-enough-1',
      nickname: null,
      avatar: 'otter',
    })
    expect(nameSchema.parse({ ...base, nickname: ' Lan Lan ', avatar: 'seal' })).toEqual({
      displayName: 'Lan',
      nickname: 'Lan Lan',
      avatar: 'seal',
    })
    expect(firstRunSchema.safeParse({ ...base, avatar: 'dragon' }).success).toBe(false)
    expect(firstRunSchema.safeParse({ ...base, nickname: 'x'.repeat(81) }).success).toBe(false)
    expect(firstRunField({ ...base, nickname: 'x'.repeat(81) })).toBe('nickname')
    expect(firstRunField({ displayName: 'Lan', nickname: 'x'.repeat(81) }, false)).toBe('nickname')
  })

  it('takes a new password only when its confirmation is equal', () => {
    const password = 'long-enough-1'
    for (const schema of [firstRunSchema, passwordSchema]) {
      const base = { displayName: 'Lan', password }
      expect(schema.safeParse({ ...base, confirmPassword: password }).success).toBe(true)
      expect(schema.safeParse({ ...base, confirmPassword: 'long-enough-2' }).success).toBe(false)
      expect(schema.safeParse(base).success).toBe(false)
    }
    expect(passwordSchema.parse({ password, confirmPassword: password })).toEqual({ password })
    expect(firstRunField({ displayName: 'Lan', password, confirmPassword: 'x' })).toBe('confirmPassword')
    expect(passwordsMatch({ password, confirmPassword: password })).toBe(true)
    expect(passwordsMatch({ password, confirmPassword: 'x' })).toBe(false)
  })

  it('turns a blank nickname into null', () => {
    expect(namesSchema.parse({ displayName: 'Lan', nickname: ' ' })).toEqual({ displayName: 'Lan', nickname: null })
  })

  it('drops rights fields (E08-REQ-16.4)', () => {
    const parsed = namesSchema.parse({ displayName: 'Lan', nickname: '', is_admin: true, status: 'active' })
    expect(parsed).not.toHaveProperty('is_admin')
    expect(parsed).not.toHaveProperty('status')
  })

  it('accepts only vi and en', () => {
    expect(localeSchema.safeParse('vi').success).toBe(true)
    expect(localeSchema.safeParse('fr').success).toBe(false)
  })

  it('accepts only an invitation or recovery link with a token', () => {
    expect(emailLinkSchema.safeParse({ token_hash: 'abc', type: 'invite' }).success).toBe(true)
    expect(emailLinkSchema.safeParse({ token_hash: 'abc', type: 'recovery' }).success).toBe(true)
    expect(emailLinkSchema.safeParse({ token_hash: 'abc', type: 'magiclink' }).success).toBe(false)
    expect(emailLinkSchema.safeParse({ token_hash: '', type: 'invite' }).success).toBe(false)
    expect(emailLinkSchema.safeParse({ type: 'invite' }).success).toBe(false)
  })

  it('needs a valid email and a password to sign in', () => {
    expect(signInSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false)
    expect(signInSchema.safeParse({ email: 'a@b.test', password: '' }).success).toBe(false)
    expect(signInSchema.safeParse({ email: 'a@b.test', password: 'x' }).success).toBe(true)
  })
})

describe('avatarSchema', () => {
  it('accepts the eight portraits and nothing else (E08-REQ-24.5)', () => {
    for (const id of ['octopus', 'turtle', 'seal', 'puffer', 'shark', 'jelly', 'penguin', 'otter']) {
      expect(avatarSchema.safeParse(id).success).toBe(true)
    }
    for (const bad of ['', 'dragon', 'Turtle', null, undefined]) expect(avatarSchema.safeParse(bad).success).toBe(false)
  })

  it('asks the email alone to send a code, and eight digits to check one', () => {
    expect(codeRequestSchema.safeParse({ email: 'lan@example.test' }).success).toBe(true)
    expect(codeRequestSchema.safeParse({ email: 'nope' }).success).toBe(false)
    expect(codeSchema.safeParse({ email: 'lan@example.test', code: ' 12345678 ' })).toMatchObject({
      success: true,
      data: { code: '12345678' },
    })
    for (const code of ['123456', '1234567', '123456789', 'abcdefgh', '1234 678', ''])
      expect(codeSchema.safeParse({ email: 'lan@example.test', code }).success, code).toBe(false)
  })

  it('takes the display name alone on a first run without a password (E08-REQ-13.2)', () => {
    expect(nameSchema.parse({ displayName: '  Lan ', password: 'x' })).toEqual({ displayName: 'Lan' })
    expect(nameSchema.safeParse({ displayName: '   ' }).success).toBe(false)
    expect(nameSchema.safeParse({ displayName: 'a'.repeat(81) }).success).toBe(false)
  })
})
