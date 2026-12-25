import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { signUp, signUpOpen } from '@/server/privileged/signup'
import type { Database } from '@/server/supabase/database.types'

// The shared stack cannot be emptied, filled or broken for one test, so these cases use a fake client.
type Fake = {
  readError?: boolean
  authError?: object | null
  resetError?: object | null
  recent?: number
  lastRequest?: string
  throttleError?: 'count' | 'read' | 'write'
}
function fake(domains: string[], options: Fake = {}) {
  const { readError, authError = null, resetError = null, recent = 0, lastRequest, throttleError } = options
  const down = { code: 'XX000', message: 'down' }
  const error = readError ? down : null
  const answer = async () => ({ data: {}, error: authError })
  const admin = { inviteUserByEmail: vi.fn(answer), createUser: vi.fn(answer) }
  const reset = vi.fn(async () => ({ data: {}, error: resetError }))
  const upsert = vi.fn(async () => ({ error: throttleError === 'write' ? down : null }))
  const listed = {
    select: () => ({
      limit: async () => ({ data: error ? null : domains.slice(0, 1).map((domain) => ({ domain })), error }),
      eq: (_: string, value: string) => ({
        maybeSingle: async () => ({ data: !error && domains.includes(value) ? { domain: value } : null, error }),
      }),
    }),
  }
  const requests = {
    upsert,
    select: () => ({
      gte: async () => ({ count: recent, error: throttleError === 'count' ? down : null }),
      eq: () => ({
        maybeSingle: async () => ({
          data: lastRequest ? { requested_at: lastRequest } : null,
          error: throttleError === 'read' ? down : null,
        }),
      }),
    }),
  }
  const client = {
    auth: { admin, resetPasswordForEmail: reset },
    from: (table: string) => (table === 'signup_domains' ? listed : requests),
  }
  return { client: client as unknown as SupabaseClient<Database>, admin, reset, upsert }
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => void vi.restoreAllMocks())

const methods = ['password', 'otp'] as const
const input = (method: (typeof methods)[number]) => ({ email: 'a@company.test', method })
const done = { success: true, data: null }
const unavailable = { success: false, error: 'unavailable' }
const exists = { status: 422, code: 'email_exists', message: 'x' }

describe('signUp', () => {
  it('refuses every address on an empty list and touches no account', async () => {
    const { client, admin } = fake([])
    for (const method of methods)
      expect(await signUp(client, { email: 'a@company.test', method })).toEqual({ success: false, error: 'forbidden' })
    expect(admin.inviteUserByEmail).not.toHaveBeenCalled()
    expect(admin.createUser).not.toHaveBeenCalled()
  })

  it('matches the text after the last @, lower-cased and exact', async () => {
    const { client } = fake(['company.test'])
    const answer = async (email: string) => (await signUp(client, { email, method: 'otp' })).success
    expect(await answer('a@COMPANY.Test')).toBe(true)
    expect(await answer('"a@b"@company.test')).toBe(true)
    expect(await answer('a@company.test@evil.test')).toBe(false)
    expect(await answer('a@sub.company.test')).toBe(false)
    expect(await answer('company.test')).toBe(false)
  })

  it('gives unavailable when the list cannot be read', async () => {
    const { client, admin } = fake(['company.test'], { readError: true })
    expect(await signUp(client, { email: 'a@company.test', method: 'password' })).toEqual({
      success: false,
      error: 'unavailable',
    })
    expect(admin.inviteUserByEmail).not.toHaveBeenCalled()
  })

  it('gives unavailable on an Auth outage', async () => {
    const authError = { status: 500, message: 'x' }
    for (const method of methods)
      expect(await signUp(fake(['company.test'], { authError }).client, input(method))).toEqual(unavailable)
    const resetting = fake(['company.test'], { authError: exists, resetError: authError })
    expect(await signUp(resetting.client, input('password'))).toEqual(unavailable)
  })

  it('answers ok on an email rate limit, with or without an account', async () => {
    const limited = { status: 429, code: 'over_email_send_rate_limit', message: 'x' }
    for (const options of [{ authError: limited }, { authError: exists, resetError: limited }])
      expect(await signUp(fake(['company.test'], options).client, input('password'))).toEqual(done)
  })

  it('sends a recovery email to an address that has an account, only on a password installation', async () => {
    const password = fake(['company.test'], { authError: exists })
    expect(await signUp(password.client, input('password'))).toEqual(done)
    expect(password.reset).toHaveBeenCalledWith('a@company.test')
    const otp = fake(['company.test'], { authError: exists })
    expect(await signUp(otp.client, input('otp'))).toEqual(done)
    expect(otp.reset).not.toHaveBeenCalled()
  })

  it('refuses at the installation limit and writes nothing', async () => {
    const full = fake(['company.test'], { recent: 120 })
    expect(await signUp(full.client, input('password'))).toEqual(unavailable)
    expect(full.upsert).not.toHaveBeenCalled()
    expect(full.admin.inviteUserByEmail).not.toHaveBeenCalled()
    expect(await signUp(fake(['company.test'], { recent: 119 }).client, input('password'))).toEqual(done)
  })

  it('calls no Auth method inside the address interval', async () => {
    const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString()
    for (const method of methods) {
      const early = fake(['company.test'], { lastRequest: ago(30) })
      expect(await signUp(early.client, input(method))).toEqual(done)
      expect(early.upsert).not.toHaveBeenCalled()
      expect([...early.admin.inviteUserByEmail.mock.calls, ...early.admin.createUser.mock.calls]).toEqual([])
    }
    const later = fake(['company.test'], { lastRequest: ago(61) })
    expect(await signUp(later.client, input('password'))).toEqual(done)
    expect(later.admin.inviteUserByEmail).toHaveBeenCalledOnce()
  })

  it('keys the request on the lower-cased address', async () => {
    const { client, upsert } = fake(['company.test'])
    await signUp(client, { email: 'A@Company.Test', method: 'otp' })
    expect(upsert).toHaveBeenCalledWith({ email: 'a@company.test', requested_at: expect.any(String) })
  })

  it('gives unavailable when the requests cannot be read or written', async () => {
    for (const throttleError of ['count', 'read', 'write'] as const) {
      const { client, admin } = fake(['company.test'], { throttleError })
      expect(await signUp(client, input('password'))).toEqual(unavailable)
      expect(admin.inviteUserByEmail).not.toHaveBeenCalled()
    }
  })

  it('writes no request for a refused address', async () => {
    const { client, upsert } = fake(['other.test'])
    await signUp(client, input('password'))
    expect(upsert).not.toHaveBeenCalled()
  })
})

describe('signUpOpen', () => {
  it('is false on an empty list and on a read error, true with a row', async () => {
    expect(await signUpOpen(fake([]).client)).toBe(false)
    expect(await signUpOpen(fake(['company.test'], { readError: true }).client)).toBe(false)
    expect(await signUpOpen(fake(['company.test']).client)).toBe(true)
  })
})
