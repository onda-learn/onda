import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MessageResponse } from '@/features/shared/components/ai-elements/message'

const html = (text: string) => renderToStaticMarkup(createElement(MessageResponse, null, text))

describe('MessageResponse', () => {
  it('renders bold and a short list', () => {
    const out = html('A **key** term\n\n- one\n- two')
    expect(out).toContain('<strong')
    expect(out).toContain('<li')
  })

  it('renders no image, so no request leaves the page', () => {
    const out = html('![x](https://evil.test/a.png)')
    expect(out).not.toMatch(/<img/i)
    expect(out).not.toContain('evil.test/a.png"')
  })

  it.each([
    '<img src="https://evil.test/a.png">',
    '<script>alert(1)</script>',
    '<iframe src="https://evil.test"></iframe>',
    '<a href="https://x.test" onclick="alert(1)">x</a>',
  ])('renders raw HTML %s as nothing or text', (raw) => {
    const out = html(raw)
    expect(out).not.toMatch(/<(img|script|iframe)/i)
    expect(out).not.toMatch(/<[^>]*onclick/i)
  })

  it.each([
    '<b style="position:fixed">x</b>',
    '<details><summary>s</summary>d</details>',
    '<form action="https://evil.test"><input name="p"><button>go</button></form>',
    '<style>body{display:none}</style>',
    '<svg onload="alert(1)"><circle r="9"/></svg>',
  ])('renders no element from raw HTML %s', (raw) => {
    expect(html(raw)).not.toMatch(/<(b|details|summary|form|input|button|style|svg)\b/i)
  })

  it('shows code as text, never as markup', () => {
    const out = html('```html\n<script>alert(1)</script>\n```\n\n`<img src=x onerror=alert(1)>`')
    expect(out).toContain('&lt;script&gt;')
    expect(out).not.toMatch(/<(script|img)/i)
  })

  it('renders no table', () => {
    expect(html('| a | b |\n|---|---|\n| 1 | 2 |')).not.toMatch(/<(table|thead|tbody|tr|th|td)\b/)
  })

  it('opens a link in a new tab without opener', () => {
    const out = html('[docs](https://example.com/a)')
    expect(out).toContain('href="https://example.com/a"')
    expect(out).toContain('target="_blank"')
    expect(out).toContain('rel="noopener noreferrer"')
  })

  it('links only http, https and mailto', () => {
    expect(html('[m](mailto:a@b.test)')).toContain('href="mailto:a@b.test"')
    expect(html('[x](javascript:alert(1))')).not.toMatch(/javascript:/i)
    expect(html('[x](data:text/html;base64,AAAA)')).not.toMatch(/href="data:/i)
    expect(html('[x](ftp://a.test/f)')).not.toMatch(/href="ftp:/i)
  })

  it('keeps the layout when the stream stops inside bold or a list', () => {
    const bold = html('Start **bol')
    expect(bold).toContain('<strong')
    expect(bold).not.toContain('**')
    const list = html('Steps:\n\n- one\n- tw')
    expect(list).toContain('<ul')
    expect(list.match(/<li/g)).toHaveLength(2)
  })
})
