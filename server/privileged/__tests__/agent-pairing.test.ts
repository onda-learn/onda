import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

const refreshSession = vi.hoisted(() => vi.fn())
vi.mock('@supabase/supabase-js', async (original) => ({
  ...(await original<object>()),
  createClient: () => ({ auth: { refreshSession } }),
}))
vi.mock('@/server/settings/supabase', () => ({ supabaseSettings: () => ({ url: 'x', publishableKey: 'x' }) }))

const { answerPairing, renewSession, startPairing } = await import('@/server/privileged/agent-pairing')

const rpc = vi.fn()
const maybeSingle = vi.fn()
const from = () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) })
const service = { rpc, from } as unknown as Parameters<typeof startPairing>[0]

afterEach(() => vi.resetAllMocks())

describe('renewing a session', () => {
  it.each([
    'refresh_token_not_found',
    'refresh_token_already_used',
    'session_not_found',
    'session_expired',
    'user_not_found',
    'user_banned',
    'validation_failed',
  ])('ends the sign-in on %s', async (code) => {
    refreshSession.mockResolvedValue({ data: { session: null }, error: new AuthApiError('gone', 400, code) })
    expect(await renewSession(service, 'token')).toEqual({ success: false, error: 'unauthenticated' })
  })

  it.each([
    new AuthApiError('slow down', 429, 'over_request_rate_limit'),
    new AuthApiError('broken', 500, 'unexpected_failure'),
    new AuthApiError('who knows', 400, undefined),
    new AuthRetryableFetchError('offline', 0),
  ])('keeps the sign-in on $message', async (error) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    refreshSession.mockResolvedValue({ data: { session: null }, error })
    expect(await renewSession(service, 'token')).toEqual({ success: false, error: 'unavailable' })
  })
})

it('tells a full installation apart from a broken one', async () => {
  rpc.mockResolvedValue({ data: 'full', error: null })
  expect(await startPairing(service, 'address')).toEqual({
    success: false,
    error: 'daily_limit',
    issues: [
      { field: 'installation', message: 'This Onda started too many pairings in the last hour. Try again in an hour.' },
    ],
  })
})

it('starts with the name of the machine', async () => {
  rpc.mockResolvedValue({ data: 'ok', error: null })
  await startPairing(service, 'address', 'Laptop')
  expect(rpc).toHaveBeenCalledWith('start_agent_pairing', expect.objectContaining({ p_device: 'Laptop' }))
})

it('returns the machine with a check, and reads it for no other answer', async () => {
  rpc.mockResolvedValueOnce({ data: 'waiting', error: null }).mockResolvedValueOnce({ data: 'confirmed', error: null })
  maybeSingle.mockResolvedValue({ data: { device: 'Laptop' }, error: null })
  expect(await answerPairing(service, 'member', 'BCFG-HJKL', 'check')).toEqual({
    success: true,
    data: { status: 'waiting', device: 'Laptop' },
  })
  expect(await answerPairing(service, 'member', 'BCFG-HJKL', 'confirm')).toEqual({
    success: true,
    data: { status: 'confirmed', device: null },
  })
  expect(maybeSingle).toHaveBeenCalledTimes(1)
})

it('fails a check that cannot read the machine', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  rpc.mockResolvedValue({ data: 'waiting', error: null })
  maybeSingle.mockResolvedValue({ data: null, error: { message: 'broken' } })
  expect(await answerPairing(service, 'member', 'BCFG-HJKL', 'check')).toEqual({ success: false, error: 'unavailable' })
})

// A Vietnamese Telex keyboard rewrites w and dd.
it('draws no W and no D', async () => {
  rpc.mockResolvedValue({ data: 'ok', error: null })
  for (let i = 0; i < 100; i++) {
    const started = await startPairing(service, 'address')
    expect(started.success && started.data.code).toMatch(/^[BCFGHJKLMNPQRSTVXZ]{4}-[BCFGHJKLMNPQRSTVXZ]{4}$/)
  }
})

it.each(['', 'BCFG-HJK', 'BCFG-HJKLM', '1234-5678'])('refuses %j without a lookup', async (code) => {
  expect(await answerPairing(service, 'member', code, 'check')).toEqual({ success: false, error: 'not_found' })
  expect(rpc).not.toHaveBeenCalled()
})
