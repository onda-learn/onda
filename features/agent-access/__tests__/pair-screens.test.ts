import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import { PairView, type PairStatus } from '@/features/agent-access/components/pair-view'
import en from '@/messages/en.json'

const render = (status: PairStatus, device?: string | null) => {
  const node = createElement(PairView, { status, name: 'Lan', device })
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  return renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
}
const text = (value: string) => value.replaceAll("'", '&#x27;')

describe('pairing screen', () => {
  it('asks for the code alone, in a field nothing prefills', () => {
    const html = render('enter')
    const input = html.match(/<input[^>]*name="code"[^>]*>/)?.[0] ?? ''
    expect(input).toContain('autoComplete="off"')
    expect(input).not.toMatch(/value="[^"]/)
    expect(input).toContain('inputMode="text"')
    expect(html.match(/data-slot="input-otp-slot"/g)).toHaveLength(8)
    // Two groups of four around a drawn dash, as the tool prints the code.
    const parts = [...html.matchAll(/data-slot="input-otp-(\w+)"/g)].map(([, part]) => part)
    const four = ['group', 'slot', 'slot', 'slot', 'slot']
    expect(parts).toEqual([...four, 'separator', ...four])
    expect(html).not.toContain(text(en.pair.noticeTitle))
  })

  it('one message covers every refused code', () => {
    const html = render('refused')
    expect(html).toContain(text(en.pair.refused))
    expect(html.match(/<input[^>]*name="code"[^>]*>/)?.[0]).toContain('aria-invalid="true"')
  })

  it.each(['unavailable', 'answer-unavailable'] as const)('an outage has its own message: %s', (status) => {
    const html = render(status)
    expect(html).toContain(text(en.unavailable.body))
    expect(html).not.toContain(text(en.pair.refused))
  })

  it('the notice names the member and offers both answers', () => {
    const html = render('notice')
    expect(html).toContain(text(en.pair.noticeWho.replace('{name}', 'Lan')))
    expect(html).toContain(en.pair.connect)
    expect(html).toContain(en.pair.decline)
    expect(html).not.toContain('name="code"')
  })

  it('the notice names the machine that asks, as text that wraps', () => {
    const device = `<img src=x>${'a'.repeat(100)}`
    const line = render('notice', device).match(/<p class="wrap-anywhere">.*?<\/p>/)?.[0]
    expect(line).toContain(`<strong>&lt;img src=x&gt;${'a'.repeat(100)}</strong>`)
  })

  it('the notice has no machine line for an older tool', () => {
    expect(render('notice', null)).not.toContain(en.pair.noticeDevice.split('<b>')[0])
  })

  it('tells the member they can close the page, naming the machine', () => {
    const html = render('connected', 'Lan-MacBook (macOS)')
    expect(html).toContain(text(en.pair.connectedDevice.replace('{device}', 'Lan-MacBook (macOS)')))
    expect(html).not.toContain(`>${text(en.pair.connectedBody)}`)
  })

  it.each(['confirming', 'declining'] as const)('locks both answers while %s', (status) => {
    expect(render(status).match(/<button[^>]*disabled=""/g)).toHaveLength(2)
  })

  it.each([
    ['connected', en.pair.connectedBody],
    ['declined', en.pair.declinedBody],
  ] as const)('ends on %s with no further answer', (status, body) => {
    const html = render(status)
    expect(html).toContain(text(body))
    expect(html).not.toContain('<button')
  })
})
