import { afterEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  signIn: vi.fn(async () => ({ success: true, data: { needsSetup: false } })),
  requestCode: vi.fn(async () => ({ success: true, data: null })),
  verifyCode: vi.fn(async () => ({ success: true, data: { needsSetup: false } })),
  setPassword: vi.fn(async () => ({ success: true, data: null })),
  completeFirstRun: vi.fn(async () => ({ success: true, data: null })),
}))
const visitor = vi.hoisted(() => ({ cookie: undefined as { value: string } | undefined }))
vi.mock('@/features/access/services/member-service', () => ({
  ...service,
  signOut: vi.fn(),
  saveAvatar: vi.fn(),
  saveLocale: vi.fn(),
  updateNames: vi.fn(),
}))
vi.mock('@/features/access/services/current-member', () => ({
  requireSession: async () => ({ success: true, data: { client: {}, memberId: 'm1' } }),
}))
vi.mock('@/server/supabase/member-client', () => ({ createMemberClient: async () => ({}) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => visitor.cookie }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { completeFirstRunAction, setPasswordAction } = await import('@/features/access/actions/member-mutation-actions')
const { requestCodeAction, signInAction, verifyCodeAction } =
  await import('@/features/access/actions/session-mutation-actions')

const form = (o: Record<string, string>) => Object.entries(o).reduce((f, [k, v]) => (f.set(k, v), f), new FormData())
const twice = { password: 'a-long-password', confirmPassword: 'a-long-password' }
const refused = { success: false, error: 'invalid' }
const login = form({ email: 'lan@example.test', password: 'a-long-password' })
const ask = form({ email: 'lan@example.test' })
const code = form({ email: 'lan@example.test', code: '12345678' })

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  visitor.cookie = undefined
})

describe('the installation picks one sign-in method, on the server', () => {
  it('password mode (also unset) refuses the code actions', async () => {
    for (const value of [undefined, 'password']) {
      vi.stubEnv('ONDA_SIGN_IN', value as string)
      expect(await requestCodeAction(ask)).toEqual(refused)
      expect(await verifyCodeAction(code)).toEqual(refused)
    }
    expect(service.requestCode).not.toHaveBeenCalled()
    expect(service.verifyCode).not.toHaveBeenCalled()
    expect(await signInAction(login)).toMatchObject({ success: true })
  })

  it('code mode refuses the password sign-in and the password write', async () => {
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    expect(await signInAction(login)).toEqual(refused)
    expect(await setPasswordAction(form({ password: 'a-long-password' }))).toEqual(refused)
    expect(service.signIn).not.toHaveBeenCalled()
    expect(service.setPassword).not.toHaveBeenCalled()
    expect(await requestCodeAction(ask)).toMatchObject({ success: true })
    expect(await verifyCodeAction(code)).toMatchObject({ success: true })
  })

  it('code mode takes a name alone on first run and never passes a password on', async () => {
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    expect(await completeFirstRunAction(form({ displayName: 'Lan', password: 'a-long-password' }))).toMatchObject({
      success: true,
    })
    expect(service.completeFirstRun).toHaveBeenCalledWith({}, 'm1', { displayName: 'Lan' }, undefined)
    expect(await completeFirstRunAction(form({ displayName: '  ' }))).toEqual(refused)
  })

  it('first run carries the nickname and the avatar in both modes, and refuses an unknown avatar', async () => {
    const more = { displayName: 'Lan', nickname: 'Lanny', avatar: 'otter' }
    vi.stubEnv('ONDA_SIGN_IN', 'otp')
    await completeFirstRunAction(form({ ...more, ...twice }))
    expect(service.completeFirstRun).toHaveBeenLastCalledWith({}, 'm1', more, undefined)
    expect(await completeFirstRunAction(form({ ...more, avatar: 'dragon' }))).toEqual(refused)
    vi.stubEnv('ONDA_SIGN_IN', 'password')
    await completeFirstRunAction(form({ ...more, ...twice }))
    expect(service.completeFirstRun).toHaveBeenLastCalledWith(
      {},
      'm1',
      { ...more, password: 'a-long-password' },
      undefined,
    )
    expect(await completeFirstRunAction(form({ ...more, avatar: 'dragon', ...twice }))).toEqual(refused)
  })

  it('password mode still needs the password on first run', async () => {
    expect(await completeFirstRunAction(form({ displayName: 'Lan' }))).toEqual(refused)
    expect(await completeFirstRunAction(form({ displayName: 'Lan', ...twice }))).toMatchObject({ success: true })
  })

  it('refuses a confirmation that differs, on first run and on recovery', async () => {
    const differs = { password: 'a-long-password', confirmPassword: 'another-password' }
    expect(await completeFirstRunAction(form({ displayName: 'Lan', ...differs }))).toEqual(refused)
    expect(await setPasswordAction(form(differs))).toEqual(refused)
    expect(service.completeFirstRun).not.toHaveBeenCalled()
    expect(service.setPassword).not.toHaveBeenCalled()
  })

  it("first run hands on the visitor's language only when it is one Onda has", async () => {
    for (const [value, expected] of [
      ['vi', 'vi'],
      ['fr', undefined],
    ] as const) {
      visitor.cookie = { value }
      await completeFirstRunAction(form({ displayName: 'Lan', ...twice }))
      expect(service.completeFirstRun).toHaveBeenLastCalledWith(
        {},
        'm1',
        { displayName: 'Lan', password: 'a-long-password' },
        expected,
      )
    }
  })
})
