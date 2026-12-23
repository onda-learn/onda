import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { verifySession } from '@/server/auth/verified-session'

const withClaims = (result: unknown) => ({ getClaims: async () => result }) as never
const throwing = (e: unknown) =>
  ({
    getClaims: async () => {
      throw e
    },
  }) as never

describe('verifySession', () => {
  it('returns the member id of a verified token', async () => {
    const r = await verifySession(withClaims({ data: { claims: { sub: 'm1' } }, error: null }))
    expect(r).toEqual({ success: true, data: { memberId: 'm1' } })
  })

  it('treats no session as signed out', async () => {
    expect(await verifySession(withClaims({ data: null, error: null }))).toEqual({
      success: false,
      error: 'unauthenticated',
    })
  })

  it('treats a token that fails verification as signed out (E08-REQ-20.1)', async () => {
    const bad = new AuthApiError('invalid JWT', 401, 'bad_jwt')
    expect(await verifySession(withClaims({ data: null, error: bad }))).toEqual({
      success: false,
      error: 'unauthenticated',
    })
  })

  it('reports an Auth outage as unavailable (E08-REQ-20.2)', async () => {
    const down = new AuthRetryableFetchError('fetch failed', 0)
    expect(await verifySession(withClaims({ data: null, error: down }))).toEqual({
      success: false,
      error: 'unavailable',
    })
    expect(await verifySession(throwing(new TypeError('fetch failed')))).toEqual({
      success: false,
      error: 'unavailable',
    })
  })
})
