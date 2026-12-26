import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import en from '@/messages/en.json'
import { SetPasswordForm } from '@/features/access/components/set-password-form'
import { SignInCodeForm, SignInForm } from '@/features/access/components/sign-in-form'
import { SignUpForm } from '@/features/access/components/sign-up-form'
import { ProfileForm } from '@/features/access/components/profile-form'

const render = (node: React.ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const email = 'lan@example.test'

it.each([
  ['password', createElement(SignInForm, { status: 'idle' })],
  ['email', createElement(SignInCodeForm, { step: 'email', email: '', status: 'idle' })],
  ['code', createElement(SignInCodeForm, { step: 'code', email, status: 'idle' })],
  ['profile', createElement(ProfileForm, { status: 'idle', displayName: 'Lan', nickname: null, avatar: null })],
] as const)('links to Onda once on the %s screen', (_, screen) => {
  expect(render(screen).match(/Powered by <a [^>]*href="https:\/\/ondalearn\.com"[^>]*>Onda<\/a>/g)).toHaveLength(1)
})

it.each([
  ['password sign-in', createElement(SignInForm, { status: 'idle' })],
  ['email', createElement(SignInCodeForm, { step: 'email', email: '', status: 'idle' })],
  ['code', createElement(SignInCodeForm, { step: 'code', email, status: 'idle' })],
  ['sign-up', createElement(SignUpForm, { method: 'password', status: 'idle', signInHref: '/sign-in' })],
  ['sign-up sent', createElement(SignUpForm, { method: 'password', status: 'sent', email, signInHref: '/sign-in' })],
] as const)('offers each language by its own name on the %s screen', (_, screen) => {
  const html = render(screen)
  expect(html).toContain('>Tiếng Việt</button>')
  expect(html).toContain('>English</button>')
})

describe('code sign-in screens', () => {
  it('step one asks the email alone', () => {
    const html = render(createElement(SignInCodeForm, { step: 'email', email: '', status: 'idle' }))
    expect(html).toContain('name="email"')
    expect(html).not.toContain('name="password"')
    expect(html).not.toContain('name="code"')
  })

  it('step two asks for the code in a field that offers the one-time code', () => {
    const html = render(createElement(SignInCodeForm, { step: 'code', email, status: 'idle' }))
    const input = html.match(/<input[^>]*name="code"[^>]*>/)?.[0] ?? ''
    expect(input).toContain('id="code"')
    expect(input).toContain('maxLength="8"')
    expect(input).toContain('inputMode="numeric"')
    expect(input).toContain('autoComplete="one-time-code"')
    expect(input).toContain('autofocus=""')
    expect(input).not.toContain('aria-invalid')
    expect(html).toContain('for="code"')
    expect(html.match(/data-slot="input-otp-slot"/g)).toHaveLength(8)
    // The email shows the code unbroken, so the field does too.
    expect(html.match(/data-slot="input-otp-group"/g)).toHaveLength(1)
    expect(html).not.toContain('data-slot="input-otp-separator"')
    expect(html).toContain(email)
    expect(html).toContain(en.signIn.resend)
    expect(html).toContain(en.signIn.otherEmail)
  })

  it('one message covers a code that does not work', () => {
    const html = render(createElement(SignInCodeForm, { step: 'code', email, status: 'error' }))
    expect(html).toContain(en.signIn.codeError)
    expect(html.match(/<input[^>]*name="code"[^>]*>/)?.[0]).toContain('aria-invalid="true"')
  })

  it('the code field locks while the code is checked', () => {
    expect(
      render(createElement(SignInCodeForm, { step: 'code', email, status: 'submitting' })).match(
        /<input[^>]*name="code"[^>]*>/,
      )?.[0],
    ).toContain('disabled=""')
  })

  it('never says OTP', () => {
    expect(JSON.stringify([en.signIn, en.setPassword])).not.toMatch(/otp/i)
  })

  it('the first run asks the name alone when there is no password', () => {
    const html = render(createElement(SetPasswordForm, { status: 'idle', nameOnly: true }))
    expect(html).toContain('name="displayName"')
    expect(html).not.toContain('name="password"')
    expect(html).toContain(en.setPassword.nameTitle)
  })

  it('the first run also offers a nickname and the eight avatars, none chosen', () => {
    for (const nameOnly of [true, false]) {
      const html = render(createElement(SetPasswordForm, { status: 'idle', nameOnly }))
      expect(html).toContain('name="nickname"')
      expect(html.match(/name="avatar"/g)).toHaveLength(8)
      expect(html).not.toMatch(/ checked=/)
      expect(html).toContain('autofocus=""')
    }
  })

  it('a recovering member sets the password alone', () => {
    const html = render(createElement(SetPasswordForm, { status: 'idle', recovery: true }))
    expect(html).toContain('name="password"')
    for (const n of ['displayName', 'nickname', 'avatar']) expect(html).not.toContain(`name="${n}"`)
  })

  it('a password is asked twice, and a mismatch is flagged on the second field', () => {
    for (const recovery of [false, true]) {
      const html = render(createElement(SetPasswordForm, { status: 'confirm-error', recovery }))
      expect(html.indexOf('name="confirmPassword"')).toBeGreaterThan(html.indexOf('name="password"'))
      expect(html.match(/<input[^>]*name="confirmPassword"[^>]*>/)?.[0]).toContain('aria-invalid="true"')
      expect(html.match(/<input[^>]*name="password"[^>]*>/)?.[0]).not.toContain('aria-invalid')
      expect(html).toContain(en.setPassword.errorConfirmPassword)
    }
    expect(render(createElement(SetPasswordForm, { status: 'idle', nameOnly: true }))).not.toContain('confirmPassword')
  })

  it('offers sign-up on a dead link only when sign-up is open', () => {
    const closed = render(createElement(SetPasswordForm, { status: 'expired-link' }))
    expect(closed).not.toContain('href="/sign-up"')
    expect(closed).toContain('>Tiếng Việt</button>')
    expect(render(createElement(SetPasswordForm, { status: 'expired-link', signUpHref: '/sign-up' }))).toContain(
      'href="/sign-up"',
    )
  })

  it('hides the language choice from a member whose saved language wins anyway', () => {
    expect(render(createElement(SetPasswordForm, { status: 'idle', languageChoice: false }))).not.toContain('English')
    expect(render(createElement(SetPasswordForm, { status: 'idle' }))).toContain('>English</button>')
  })

  it('a password equal to the current one gets its own message', () => {
    const html = render(createElement(SetPasswordForm, { status: 'same-password' }))
    expect(html).toContain(en.setPassword.errorSamePassword)
    expect(html).not.toContain('at least')
  })

  it('a nickname that is too long is flagged beside its field', () => {
    const html = render(createElement(SetPasswordForm, { status: 'nickname-error', nameOnly: true }))
    expect(html).toContain(en.setPassword.errorNickname)
  })
})
