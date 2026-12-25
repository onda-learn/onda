import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import en from '@/messages/en.json'
import { ActivityLabel } from '@/features/learning/components/activity-label'
import { ActivityProgress } from '@/features/learning/components/activity-progress'

const render = (node: React.ReactNode) =>
  // eslint-disable-next-line react/no-children-prop -- the typed overload wants children as a prop
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale: 'en', messages: en, children: node }))
const label = (title: string | null, description: string | null) =>
  render(createElement(ActivityLabel, { title, description }))

describe('activity label', () => {
  it('renders nothing without a title or a description', () => {
    expect(label(null, null)).toBe('')
  })

  it('shows the title alone, or with the description', () => {
    expect(label('Watch', null)).toMatch(/<h2[^>]*>Watch<\/h2>/)
    expect(label('Watch', null)).not.toContain('<p')
    expect(label('Watch', 'Two minutes')).toMatch(/<h2[^>]*>Watch<\/h2><p[^>]*>Two minutes<\/p>/)
  })

  it('a segment link carries the title when there is one', () => {
    const html = render(
      createElement(ActivityProgress, { current: 1, total: 2, hrefs: ['/a', '/b'], titles: ['Watch', null] }),
    )
    expect(html).toContain('aria-label="Open step 1: Watch"')
    expect(html).toContain('aria-label="Open step 2"')
  })
})
