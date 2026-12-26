import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { signUp, signUpOpen } from '@/server/privileged/signup'
import type { Database } from '@/server/supabase/database.types'

// The shared stack cannot be emptied, filled or broken for one test, so these cases use a fake client.
type Fake = {
  readError?: boolean
  authError?: object | null
  resetError?: object | null
  claim?: 'ok' | 'wait' | 'full'
  claimError?: boolean
}
function fake(domains: string[], options: Fake = {}) {
  const { readError, authError = null, resetError = null, claim = 'ok', claimError } = options
  const down = { code: 'XX000', message: 'down' }
  const error = readError ? down : null
  const answer = async () => ({ data: {}, error: authError })
  const admin = { inviteUserByEmail: vi.fn(answer), createUser: vi.fn(answer) }
  const reset = vi.fn(async () => ({ data: {}, error: resetError }))
  const rpc = vi.fn(async () => ({ data: claimError ? null : claim, error: claimError ? down : null }))
  const release = vi.fn(async () => ({ error: null }))
  const update = vi.fn(() => ({ eq: release }))
  const listed = {
    select: () => ({
      limit: async () => ({ data: error ? null : domains.slice(0, 1).map((domain) => ({ domain })), error }),
      eq: (_: string, value: string) => ({
        maybeSingle: async () => ({ data: !error && domains.includes(value) ? { domain: value } : null, error }),
      }),
    }),
  }
  const client = {
    auth: { admin, resetPasswordForEmail: reset },
    from: (table: string) => (table === 'signup_domains' ? listed : { update }),
    rpc,
  }
  return { client: client as unknown as SupabaseClient<Database>, admin, reset, rpc, update, release }
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => void vi.restoreAllMocks())

const methods = ['password', 'otp'] as const
const input = (method: (typeof methods)[number]) => ({ email: 'a@company.test', method })
const done = { success: true, data: { fresh: true } }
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

  it('refuses a full hour and calls no Auth method', async () => {
    const full = fake(['company.test'], { claim: 'full' })
    expect(await signUp(full.client, input('password'))).toEqual(unavailable)
    expect(full.admin.inviteUserByEmail).not.toHaveBeenCalled()
  })

  it('accepts a throttled address without calling Auth', async () => {
    for (const method of methods) {
      const early = fake(['company.test'], { claim: 'wait' })
      expect(await signUp(early.client, input(method))).toEqual({ success: true, data: { fresh: false } })
      expect([...early.admin.inviteUserByEmail.mock.calls, ...early.admin.createUser.mock.calls]).toEqual([])
    }
  })

  it('claims the lower-cased address', async () => {
    const { client, rpc } = fake(['company.test'])
    await signUp(client, { email: 'A@Company.Test', method: 'otp' })
    expect(rpc).toHaveBeenCalledWith('claim_signup_request', { p_email: 'a@company.test' })
  })

  it('gives unavailable when the claim fails', async () => {
    const { client, admin } = fake(['company.test'], { claimError: true })
    expect(await signUp(client, input('password'))).toEqual(unavailable)
    expect(admin.inviteUserByEmail).not.toHaveBeenCalled()
  })

  it('releases the claim on an Auth outage, so a retry calls Auth again', async () => {
    for (const method of methods) {
      const down = fake(['company.test'], { authError: { status: 500, message: 'x' } })
      expect(await signUp(down.client, input(method))).toEqual(unavailable)
      expect(down.update).toHaveBeenCalledWith({ requested_at: new Date(0).toISOString() })
      expect(down.release).toHaveBeenCalledWith('email', 'a@company.test')
      expect(await signUp(down.client, input(method))).toEqual(unavailable)
      const auth = method === 'otp' ? down.admin.createUser : down.admin.inviteUserByEmail
      expect(auth).toHaveBeenCalledTimes(2)
    }
  })

  it('keeps the claim on an email rate limit', async () => {
    const limited = { status: 429, code: 'over_email_send_rate_limit', message: 'x' }
    const { client, update } = fake(['company.test'], { authError: limited })
    await signUp(client, input('password'))
    expect(update).not.toHaveBeenCalled()
  })

  it('claims nothing for a refused address', async () => {
    const { client, rpc } = fake(['other.test'])
    await signUp(client, input('password'))
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('signUpOpen', () => {
  it('is false on an empty list and on a read error, true with a row', async () => {
    expect(await signUpOpen(fake([]).client)).toBe(false)
    expect(await signUpOpen(fake(['company.test'], { readError: true }).client)).toBe(false)
    expect(await signUpOpen(fake(['company.test']).client)).toBe(true)
  })
})
