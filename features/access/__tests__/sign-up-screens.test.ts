import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { expect, it } from 'vitest'
import en from '@/messages/en.json'
import { SignUpForm } from '@/features/access/components/sign-up-form'

it('lets a visitor leave "check your email" for another address, with the heading ready for focus', () => {
  const screen = createElement(SignUpForm, {
    method: 'password',
    status: 'sent',
    email: 'lan@example.test',
    signInHref: '/sign-in',
  })
  const html = renderToStaticMarkup(
    // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
    createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: screen }),
  )
  expect(html).toMatch(new RegExp(`<a[^>]*href="/sign-up"[^>]*>${en.signIn.otherEmail}</a>`))
  expect(html).toMatch(/<h1[^>]*tabindex="-1"/)
})
