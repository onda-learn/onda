import { describe, expect, it } from 'vitest'
import { defaultCases, loadCases } from '../cases.ts'

describe('loading the eval cases', () => {
  it('holds cases 1 to 64, each with at least one check', () => {
    const cases = defaultCases()
    expect(cases.map((c) => c.n)).toEqual(Array.from({ length: 64 }, (_, i) => i + 1))
    for (const c of cases) expect(c.checks.length, `case ${c.n}`).toBeGreaterThan(0)
  })

  it('takes an author case with a draft, and refuses one without a draft or a draft without the author', () => {
    const base = {
      n: 1,
      name: 'x',
      turns: [{ step: 'home', language: 'vi', text: 'hi' }],
      checks: [{ kind: 'only_slide_changed', n: 2, shorter: true }],
    }
    expect(loadCases([{ ...base, agent: 'author', draft: 'drafted' }])).toHaveLength(1)
    expect(() => loadCases([{ ...base, agent: 'author' }])).toThrow()
    expect(() => loadCases([{ ...base, draft: 'empty' }])).toThrow()
  })

  it('takes a seeded journal and a tidy-up on a case, and refuses a seed of no days or no text', () => {
    const base = {
      n: 1,
      name: 'x',
      turns: [{ step: 'home', language: 'en', text: 'hi' }],
      checks: [{ kind: 'journal_matches', any: ['a'] }],
    }
    expect(loadCases([{ ...base, tidy: true, journal: [{ daysAgo: 30, title: 'T', body: 'B' }] }])).toHaveLength(1)
    expect(() => loadCases([{ ...base, journal: [{ daysAgo: 0, title: 'T', body: 'B' }] }])).toThrow()
    expect(() => loadCases([{ ...base, journal: [{ daysAgo: 3, title: '', body: 'B' }] }])).toThrow()
  })

  it('takes an opening turn and an absence on a case, and refuses an absence of no days or no items', () => {
    const base = {
      n: 1,
      name: 'x',
      lesson: 'none',
      turns: [{ step: 'home', language: 'vi', opener: true }],
      checks: [{ kind: 'reply_never_matches', any: ['\\d'] }],
    }
    expect(loadCases([{ ...base, away: { days: 10, due: 8 } }])).toHaveLength(1)
    expect(() => loadCases([{ ...base, away: { days: 0, due: 8 } }])).toThrow()
    expect(() => loadCases([{ ...base, away: { days: 10, due: -1 } }])).toThrow()
  })

  it('takes a first-meeting turn, and refuses a turn with nothing to send', () => {
    const base = { n: 1, name: 'x', lesson: 'none', checks: [{ kind: 'language', is: 'vi' }] }
    expect(
      loadCases([
        {
          ...base,
          turns: [
            { step: 'home', language: 'vi', meeting: true },
            { step: 'home', language: 'vi', text: 'Mình làm kế toán.' },
          ],
        },
      ]),
    ).toHaveLength(1)
    expect(() => loadCases([{ ...base, turns: [{ step: 'home', language: 'vi' }] }])).toThrow()
  })

  it('refuses a check of an unknown kind', () => {
    const bad = {
      n: 1,
      name: 'x',
      turns: [{ step: 'video', language: 'vi', text: 'hi' }],
      checks: [{ kind: 'sounds_nice' }],
    }
    expect(() => loadCases([bad])).toThrow()
  })

  it('refuses a case without checks, a turn without text or choice, a pattern that is not a regular expression and a repeated number', () => {
    const turn = { step: 'video', language: 'vi', text: 'hi' }
    const ok = { n: 1, name: 'x', turns: [turn], checks: [{ kind: 'no_model_call' }] }
    expect(loadCases([ok])).toHaveLength(1)
    expect(() => loadCases([{ ...ok, checks: [] }])).toThrow()
    expect(() => loadCases([{ ...ok, turns: [{ step: 'video', language: 'vi' }] }])).toThrow()
    expect(() => loadCases([{ ...ok, checks: [{ kind: 'reply_matches', any: ['('] }] }])).toThrow()
    expect(() => loadCases([ok, ok])).toThrow()
  })
})
