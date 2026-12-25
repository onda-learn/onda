import { afterEach, describe, expect, it, vi } from 'vitest'

const set = vi.fn()
vi.mock('next/headers', () => ({ cookies: async () => ({ set }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/features/access/services/member-service', () => ({
  saveLocale: async () => ({ success: true, data: null }),
}))
vi.mock('@/features/access/services/current-member', () => ({
  requireSession: async () => ({ success: true, data: { client: {}, memberId: 'm1' } }),
}))

const { saveLocaleAction, setVisitorLocaleAction } = await import('@/features/access/actions/member-mutation-actions')

const cookie = ['onda_locale', 'vi', { path: '/', maxAge: 31536000, sameSite: 'lax' }]

afterEach(() => vi.clearAllMocks())

describe('the browser keeps the language choice', () => {
  it('a visitor choice sets the cookie for a year', async () => {
    expect(await setVisitorLocaleAction('vi')).toEqual({ success: true, data: null })
    expect(set).toHaveBeenCalledWith(...cookie)
  })

  it('refuses an unsupported language', async () => {
    expect(await setVisitorLocaleAction('fr')).toEqual({ success: false, error: 'invalid' })
    expect(set).not.toHaveBeenCalled()
  })

  it("a member's own change sets the same cookie", async () => {
    await saveLocaleAction('vi')
    expect(set).toHaveBeenCalledWith(...cookie)
  })
})
