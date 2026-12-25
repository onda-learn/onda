import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { expect, it, vi } from 'vitest'
import en from '@/messages/en.json'
import Home from '../../home/page'
import Ocean from '../../ocean/page'
import Profile from '../../profile/page'
import Review from '../../review/page'

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }))
vi.mock('@/features/companion/components/may-home-dialog', () => ({
  MayHomeDialog: ({ returnTo, open }: { returnTo: string; open: boolean }) =>
    createElement('div', { 'data-return': returnTo, hidden: !open }),
}))

it.each([
  ['home', Home],
  ['ocean', Ocean],
  ['profile', Profile],
  ['review', Review],
] as const)('connects Mây to the %s screen and starts closed', async (from, page) => {
  const screen = await page({ searchParams: Promise.resolve({ state: 'may' }) })
  const html = renderToStaticMarkup(
    // eslint-disable-next-line react/no-children-prop -- the typed overload requires children in props
    createElement(NextIntlClientProvider, { locale: 'en', timeZone: 'UTC', messages: en, children: screen }),
  )
  expect(html).toContain(en.companion.askTitle)
  expect(html).toContain(`data-return="${from}" hidden`)
})
