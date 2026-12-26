import { createElement, isValidElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PairPage from '@/app/pair/page'
import SignInPage from '@/app/sign-in/page'
import { memberPage } from '@/features/access/components/member-page'
import { SignInScreen } from '@/features/access/components/sign-in-screen'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'

const mocks = vi.hoisted(() => ({
  member: vi.fn(),
  replace: vi.fn(),
  submit: undefined as ((form: FormData) => Promise<unknown>) | undefined,
}))

// The real redirect throws too, so nothing after it runs.
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
  useRouter: () => ({ replace: mocks.replace }),
}))
vi.mock('@/features/access/services/current-member', () => ({ currentMember: mocks.member }))
vi.mock('@/features/access/actions/session-mutation-actions', () => {
  const signedIn = async () => ({ success: true, data: { needsSetup: false } })
  return { signInAction: signedIn, requestCodeAction: signedIn, verifyCodeAction: signedIn }
})
vi.mock('@/features/access/components/use-visitor-locale', () => ({ useVisitorLocale: () => () => {} }))
vi.mock('@/features/access/components/sign-in-form', () => {
  const Form = ({ onSubmit }: { onSubmit: (form: FormData) => Promise<unknown> }) => {
    mocks.submit = onSubmit
    return null
  }
  return { SignInForm: Form, SignInCodeForm: Form }
})
vi.mock('@/features/agent-access/components/pair-screen', () => ({ PairScreen: () => null }))
vi.mock('@/server/privileged/signup-server', () => ({ isSignUpOpen: async () => false }))
vi.mock('@/server/settings/sign-in-method', () => ({ signInMethod: () => 'password' }))

const signedOut = () => mocks.member.mockResolvedValue({ success: false, error: 'unauthenticated' })
const signedIn = () => mocks.member.mockResolvedValue({ success: true, data: { profile: { display_name: 'Lan' } } })
const signInPage = (next?: string | string[]) => SignInPage({ searchParams: Promise.resolve({ next }) })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('a signed-out member', () => {
  it('leaves /pair for a sign-in that names it', async () => {
    signedOut()
    await expect(PairPage()).rejects.toThrow(/^redirect \/sign-in\?next=pair$/)
  })

  it('leaves every other page for the plain sign-in', async () => {
    signedOut()
    await expect(memberPage(() => null)).rejects.toThrow(/^redirect \/sign-in$/)
  })
})

// The mocked router makes the hook a plain function.
it.each([
  ['pair', '/sign-in?next=pair'],
  [undefined, '/sign-in'],
] as const)('sends a session that ended on %j to %s', (back, to) => {
  expect(useAccessRedirect(back)('unauthenticated')).toBe(true)
  expect(mocks.replace).toHaveBeenCalledWith(to)
})

const unknown = [undefined, '', '/pair', 'https://example.test', 'toString', ['pair', 'pair']]

describe.each([['pair', '/pair'], ...unknown.map((next) => [next, '/'] as const)] as const)('next=%j', (next, to) => {
  it('sends a member already signed in there', async () => {
    signedIn()
    await expect(signInPage(next as string)).rejects.toThrow(new RegExp(`^redirect ${to}$`))
  })

  it('tells the sign-in screen to go there', async () => {
    signedOut()
    const shell = (await signInPage(next as string)) as ReactElement<{ children: unknown }>
    const screen = shell.props.children
    expect(isValidElement<{ destination: string }>(screen) && screen.props.destination).toBe(to)
  })
})

it('keeps first run ahead of the destination', async () => {
  mocks.member.mockResolvedValue({ success: true, data: { profile: { display_name: null } } })
  await expect(signInPage('pair')).rejects.toThrow(/^redirect \/set-password$/)
})

// The code screen starts on its email step, so its submit asks for a code and goes nowhere; the e2e has passwords too.
it('goes to the destination after a password sign-in', async () => {
  renderToStaticMarkup(createElement(SignInScreen, { method: 'password', destination: '/pair' }))
  await mocks.submit!(new FormData())
  expect(mocks.replace).toHaveBeenCalledWith('/pair')
})
