import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SlideCard } from '@/features/learning/components/slide-card'
import type { Slide } from '@/server/lessons/lesson-content'

const id = crypto.randomUUID()
const risky = '<b>x</b> **y** <img src=x onerror=1>'
const html = (slide: Slide, imageUrl?: string) => renderToStaticMarkup(createElement(SlideCard, { slide, imageUrl }))
const escaped = '&lt;b&gt;x&lt;/b&gt; **y** &lt;img src=x onerror=1&gt;'

describe('SlideCard (E11-REQ-3)', () => {
  const every: Slide[] = [
    { id, layout: 'title', title: risky, subtitle: risky },
    { id, layout: 'points', title: risky, points: [risky] },
    { id, layout: 'image', title: risky, caption: risky, image: { file_id: id, alt: 'A chart' } },
    { id, layout: 'quote', quote: risky, attribution: risky },
    {
      id,
      layout: 'comparison',
      title: risky,
      left: { label: risky, points: [risky] },
      right: { label: 'Open', points: [risky] },
    },
    { id, layout: 'steps', title: risky, steps: [risky, risky] },
  ]

  it.each(every.map((s) => [s.layout, s] as const))(
    'shows the characters of a %s slide as written, with no bold or image element',
    (_, slide) => {
      const out = html(slide)
      expect(out).toContain(escaped)
      expect(out).not.toMatch(/<b>|<img/)
    },
  )

  it('draws no image without a url, and one with it', () => {
    const slide = every[2]!
    expect(html(slide)).not.toContain('<img')
    expect(html(slide, 'https://files.example/a.png')).toContain('<img src="https://files.example/a.png" alt="A chart"')
  })
})
