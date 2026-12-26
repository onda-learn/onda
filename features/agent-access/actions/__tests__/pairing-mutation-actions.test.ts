import { afterEach, describe, expect, it, vi } from 'vitest'

const answerPairing = vi.hoisted(() => vi.fn())
const requireSession = vi.hoisted(() => vi.fn())
const requireActiveMember = vi.hoisted(() => vi.fn())
vi.mock('@/server/privileged/agent-pairing-server', () => ({ answerPairing }))
vi.mock('@/features/access/services/current-member', () => ({ requireSession }))
vi.mock('@/server/auth/active-member', () => ({ requireActiveMember }))

const { answerCodeAction, checkCodeAction } = await import('@/features/agent-access/actions/pairing-mutation-actions')

const signedIn = { success: true, data: { client: {}, memberId: 'member-1' } }
const active = { success: true, data: null }

afterEach(() => vi.resetAllMocks())

describe('pairing actions', () => {
  it.each(['unauthenticated', 'unavailable'])('stops at a %s session', async (error) => {
    requireSession.mockResolvedValue({ success: false, error })
    expect(await checkCodeAction('BCFG-HJKL')).toEqual({ success: false, error })
    expect(answerPairing).not.toHaveBeenCalled()
  })

  it('stops a member who is no longer active', async () => {
    requireSession.mockResolvedValue(signedIn)
    requireActiveMember.mockResolvedValue({ success: false, error: 'forbidden' })
    expect(await answerCodeAction('BCFG-HJKL', 'confirm')).toEqual({ success: false, error: 'forbidden' })
    expect(answerPairing).not.toHaveBeenCalled()
  })

  it('checks and answers as the signed-in member', async () => {
    requireSession.mockResolvedValue(signedIn)
    requireActiveMember.mockResolvedValue(active)
    await checkCodeAction('bcdf ghjk')
    await answerCodeAction('bcdf ghjk', 'decline')
    expect(answerPairing.mock.calls).toEqual([
      ['member-1', 'bcdf ghjk', 'check'],
      ['member-1', 'bcdf ghjk', 'decline'],
    ])
  })

  it('passes the machine of a checked code on', async () => {
    requireSession.mockResolvedValue(signedIn)
    requireActiveMember.mockResolvedValue(active)
    const checked = { success: true, data: { status: 'waiting', device: 'Laptop' } }
    answerPairing.mockResolvedValue(checked)
    expect(await checkCodeAction('BCFGHJKL')).toEqual(checked)
  })

  it('refuses a malformed call before the lookup', async () => {
    requireSession.mockResolvedValue(signedIn)
    requireActiveMember.mockResolvedValue(active)
    expect(await checkCodeAction('B'.repeat(65))).toEqual({ success: false, error: 'invalid' })
    expect(await answerCodeAction('BCFGHJKL', 'check' as 'confirm')).toEqual({ success: false, error: 'invalid' })
    expect(answerPairing).not.toHaveBeenCalled()
  })
})
