import { afterEach, describe, expect, it, vi } from 'vitest'

const signUpByEmail = vi.hoisted(() => vi.fn())
const requestCode = vi.hoisted(() => vi.fn())
const releaseSignUp = vi.hoisted(() => vi.fn())
vi.mock('@/server/privileged/signup-server', () => ({ signUpByEmail, releaseSignUp }))
vi.mock('@/features/access/services/member-service', () => ({ requestCode }))
vi.mock('@/server/supabase/member-client', () => ({ createMemberClient: async () => ({}) }))

const { signUpAction } = await import('@/features/access/actions/sign-up-mutation-actions')

const form = (email: string) => {
  const data = new FormData()
  data.set('email', email)
  return data
}
const done = { success: true, data: null }
const signedUp = { success: true, data: { fresh: true } }
const email = 'lan@example.test'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('sign-up', () => {
  it('refuses a bad address before any lookup', async () => {
    expect(await signUpAction(form('lan@'))).toEqual({ success: false, error: 'invalid' })
    expect(signUpByEmail).not.toHaveBeenCalled()
  })

  it('passes a refused domain on and sends no code', async () => {
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    signUpByEmail.mockResolvedValue({ success: false, error: 'forbidden' })
    expect(await signUpAction(form(email))).toEqual({ success: false, error: 'forbidden' })
    expect(requestCode).not.toHaveBeenCalled()
  })

  it('leaves the email to the invitation on a password installation', async () => {
    signUpByEmail.mockResolvedValue(signedUp)
    expect(await signUpAction(form(email))).toEqual(done)
    expect(signUpByEmail).toHaveBeenCalledWith({ email, method: 'password' })
    expect(requestCode).not.toHaveBeenCalled()
  })

  it('sends the sign-in code on a code installation', async () => {
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    signUpByEmail.mockResolvedValue(signedUp)
    requestCode.mockResolvedValue(done)
    expect(await signUpAction(form(email))).toEqual(done)
    expect(signUpByEmail).toHaveBeenCalledWith({ email, method: 'otp' })
    expect(requestCode).toHaveBeenCalledWith({}, { email })
    expect(releaseSignUp).not.toHaveBeenCalled()
  })

  it('releases the request when the code cannot be sent, so a retry sends one', async () => {
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    signUpByEmail.mockResolvedValue(signedUp)
    requestCode.mockResolvedValue({ success: false, error: 'unavailable' })
    expect(await signUpAction(form(email))).toEqual({ success: false, error: 'unavailable' })
    expect(releaseSignUp).toHaveBeenCalledWith(email)
  })

  it('sends no second code for a throttled request', async () => {
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    signUpByEmail.mockResolvedValue({ success: true, data: { fresh: false } })
    expect(await signUpAction(form(email))).toEqual(done)
    expect(requestCode).not.toHaveBeenCalled()
  })
})
