import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import config from '../../../next.config.ts'
import {
  loadPages,
  plannedInText,
  pagesOf,
  parsePage,
  readPageOf,
  stripLinks,
  stripPlanned,
  type Page,
} from '../pages.ts'

const front = (extra: string, body: string) =>
  `---\ntitle: "T"\ndescription: "Says something."\n${extra}\n---\n${body}\n`

describe('stripPlanned', () => {
  it('removes a Planned section up to the next heading of the same or a higher level, whatever its form', () => {
    const md = [
      '# Page',
      'Kept.',
      '## Planned',
      'Gone 1.',
      '### Deeper',
      'Gone 2.',
      '## Planned: later thing',
      'Gone 3.',
      '## Rules',
      'Kept 2.',
      '### Sub',
      'Kept 3.',
    ].join('\n')
    expect(stripPlanned(md)).toBe(['# Page', 'Kept.', '## Rules', 'Kept 2.', '### Sub', 'Kept 3.'].join('\n'))
  })

  it('ends a deep Planned section at a higher heading, and keeps a heading that only contains the word', () => {
    const md = ['## Rules', '### Planned: x', 'Gone.', '## Next', 'Kept.', '## What was planned', 'Kept too.'].join(
      '\n',
    )
    expect(stripPlanned(md)).toBe(['## Rules', '## Next', 'Kept.', '## What was planned', 'Kept too.'].join('\n'))
  })

  it('does not read a line inside a code block as a heading', () => {
    const md = [
      '## Planned',
      'Gone.',
      '```',
      '## Rules',
      '```',
      '## Rules',
      '```mermaid',
      '# not a heading',
      '```',
    ].join('\n')
    expect(stripPlanned(md)).toBe(['## Rules', '```mermaid', '# not a heading', '```'].join('\n'))
  })
})

describe('plannedInText', () => {
  it('finds planned behavior marked in running text, in any case', () => {
    expect(plannedInText('A rule. **Planned.** More.')).toHaveLength(1)
    expect(plannedInText('The remaining changes are planned.')).toHaveLength(1)
    expect(plannedInText('## A planned thing')).toHaveLength(1)
  })

  it('finds nothing when planned behavior sits under a Planned heading, in a link target or in a code block', () => {
    expect(plannedInText('## Planned: later\nIt is planned.\n### Deeper\n**Planned.**\n## Rules\nFine.')).toEqual([])
    expect(plannedInText('See [a quiz](lesson-activities.md#planned-quizzes).')).toEqual([])
    expect(plannedInText('```\nplanned\n```')).toEqual([])
  })

  it('finds nothing in the real pages that are built', () => {
    for (const page of ['features', 'workflows'].flatMap((d) =>
      readdirSync(`docs/${d}`).map((n) => `docs/${d}/${n}`),
    )) {
      if (page.endsWith('README.md')) continue
      const text = readFileSync(page, 'utf8')
      if (/^shipped: false$/m.test(text)) continue
      expect({ page, found: plannedInText(text.replace(/^---\n[\s\S]*?\n---\n/, '')) }).toEqual({ page, found: [] })
    }
  })
})

describe('stripLinks', () => {
  it('keeps the text of a link to a file and an anchor, and keeps a web link whole', () => {
    expect(stripLinks('See [the map](courses.md#course-map), [rules](#rules) and [site](https://example.com/a).')).toBe(
      'See the map, rules and [site](https://example.com/a).',
    )
  })
})

describe('parsePage', () => {
  it('reads the fields of the front matter and returns the body without it', () => {
    const page = parsePage('features/x', front('audience: [learner, admin]\nshipped: true', '# X\n\nBody.'))
    expect(page).toMatchObject({
      key: 'features/x',
      title: 'T',
      description: 'Says something.',
      audience: ['learner', 'admin'],
      shipped: true,
    })
    expect(page.body).toBe('# X\n\nBody.')
  })
})

const make = (key: string, audience: string[], shipped = true, body = '# T\n\nBody.'): Page => ({
  key,
  title: key,
  description: 'd',
  audience,
  shipped,
  body,
})
const pages = [
  make('features/learn', ['learner']),
  make('features/both', ['learner', 'admin']),
  make('workflows/admin', ['admin']),
  make('workflows/op', ['operator']),
  make('features/draft', ['learner'], false),
]
const learner = { id: 'l', isAdmin: false }
const admin = { id: 'a', isAdmin: true }

describe('pagesOf', () => {
  it('lists the learner pages for a learner, and the admin pages too for an admin, and never a page that is not shipped', () => {
    expect(pagesOf(pages, learner).map((p) => p.key)).toEqual(['features/learn', 'features/both'])
    expect(pagesOf(pages, admin).map((p) => p.key)).toEqual(['features/learn', 'features/both', 'workflows/admin'])
  })
})

describe('readPageOf', () => {
  it('reads a listed page', () => {
    expect(readPageOf(pages, learner, 'features/learn')).toEqual({ ok: true, content: '# T\n\nBody.' })
    expect(readPageOf(pages, admin, 'workflows/admin')).toMatchObject({ ok: true })
  })

  it.each([
    '../README',
    '../../AGENTS',
    '/etc/passwd',
    '/docs/features/learn.md',
    'features/learn.md',
    'features/../features/learn',
    'features/README',
    'README',
    'features/draft',
    'workflows/op',
    'workflows/admin',
    '',
  ])('refuses %j for a learner', (key) => {
    expect(readPageOf(pages, learner, key)).toMatchObject({ ok: false })
  })

  it('refuses an operator page and a page that is not shipped, also to an admin', () => {
    expect(readPageOf(pages, admin, 'workflows/op')).toMatchObject({ ok: false })
    expect(readPageOf(pages, admin, 'features/draft')).toMatchObject({ ok: false })
  })
})

describe('the real pages', () => {
  const real = loadPages('docs')

  it('hold no front matter, no Planned section, no link to a file and no unshipped page', () => {
    expect(real.length).toBeGreaterThan(0)
    for (const page of real) {
      expect(page.shipped).toBe(true)
      expect(page.body).not.toMatch(/^---$/m)
      expect(page.body).not.toMatch(/^#+ +Planned/m)
      expect(page.body).not.toMatch(/\]\((?!https?:)/)
    }
    expect(real.map((p) => p.key)).not.toContain('features/README')
    expect(real.map((p) => p.key)).toContain('features/lesson-activities')
  })

  it('give a learner the learner pages and an admin the admin pages too, and nobody an operator-only page', () => {
    expect(pagesOf(real, learner).map((p) => p.key)).toEqual(
      expect.arrayContaining([
        'features/my-ocean',
        'features/learning-progress',
        'features/companion',
        'features/why-onda',
        'workflows/take-lesson',
      ]),
    )
    expect(pagesOf(real, learner).map((p) => p.key)).not.toContain('features/courses-admin')
    expect(pagesOf(real, admin).map((p) => p.key)).toEqual(
      expect.arrayContaining(pagesOf(real, learner).map((p) => p.key)),
    )
    expect(pagesOf(real, admin).length).toBeGreaterThanOrEqual(pagesOf(real, learner).length)
  })

  it('keep the largest page small enough for one tool result', () => {
    const largest = Math.max(...real.map((p) => JSON.stringify({ page: p.key, content: p.body }).length))
    console.log(`largest stripped page, as a tool result: ${largest} characters`)
    expect(largest).toBeLessThan(18_000)
  })
})

describe('the build', () => {
  it('carries the feature and workflow pages into the standalone build', () => {
    const includes = (config.outputFileTracingIncludes as Record<string, string[]>)['/**']!
    expect(includes).toEqual(expect.arrayContaining(['./docs/features/*.md', './docs/workflows/*.md']))
  })
})
