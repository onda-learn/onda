import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { expect, it, vi } from 'vitest'
import en from '@/messages/en.json'
import Page from '../page'

const getMemberList = vi.hoisted(() => vi.fn())
vi.mock('@/features/ocean/services/member-reads', () => ({ getMemberList }))
vi.mock('@/features/shared/components/screen-shell', () => ({
  ScreenShell: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/features/access/components/member-page', () => ({
  memberPage: (render: (member: object) => unknown) => render({ client: {}, memberId: 'me' }),
}))

const show = async () => {
  const page = (await Page()) as ReactElement
  const props = { locale: 'en', messages: en, timeZone: 'UTC', children: page }
  return renderToStaticMarkup(createElement(NextIntlClientProvider, props))
}
const member = (id: string, isYou: boolean) => ({ id, name: id, avatar: null, isYou, treasures: [] })

it('leads the own row to My Ocean and another row to that member', async () => {
  getMemberList.mockResolvedValue({ success: true, data: [member('other', false), member('me', true)] })
  expect((await show()).match(/href="[^"]*"/g)).toEqual(['href="/members/other"', 'href="/ocean"'])
})

it('offers a retry when the members cannot be read', async () => {
  getMemberList.mockResolvedValue({ success: false, error: 'unavailable' })
  const html = await show()
  expect(html).toContain('href="/members"')
  expect(html).toContain(en.members.loadError)
})
