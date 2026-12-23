import { describe, expect, it } from 'vitest'
import { adrProblems, brokenLinks, liveTables } from '../docs-rules.ts'

describe('brokenLinks', () => {
  const pages = (extra: Record<string, string>) =>
    new Map(Object.entries({ 'docs/b.md': '# B\n\n## The `x` rule, part 2\n\n## Same\n\n## Same\n', ...extra }))
  const links = (text: string, exists = () => false) => brokenLinks(pages({ 'docs/a.md': text }), exists)

  it('passes a page, a heading and a heading of the same page', () =>
    expect(links('# A\n\n[b](b.md) [r](b.md#the-x-rule-part-2) [a](#a)')).toEqual([]))
  it('numbers a repeated heading', () => expect(links('[s](b.md#same-1)')).toEqual([]))
  it('fails a missing file, with its line', () =>
    expect(links('one\n[c](c.md)')).toEqual(['docs/a.md:2: c.md does not exist']))
  it('fails a missing heading', () =>
    expect(links('[c](b.md#gone)')).toEqual(['docs/a.md:1: b.md#gone names no heading']))
  it('accepts a file or folder that is not a page', () => expect(links('[c](../lib/)', () => true)).toEqual([]))
  it('ignores addresses, code spans and code blocks', () =>
    expect(links('[u](https://x.y/z) `[c](c.md)`\n\n```md\n[c](c.md)\n```')).toEqual([]))
  it('checks an image and a link around it', () => expect(links('[![i](i.png)](c.md)')).toHaveLength(2))
  it('checks the related pages in the front matter', () =>
    expect(links('---\nrelated: [b.md, c.md]\n---\n')).toEqual(['docs/a.md:2: c.md does not exist']))
})

describe('adrProblems', () => {
  it('passes one file for each number, all in the index', () =>
    expect(adrProblems(['0001-a.md', 'README.md'], '[0001](0001-a.md)')).toEqual([]))
  it('fails a number used twice', () =>
    expect(adrProblems(['0001-a.md', '0001-b.md'], '0001-a.md 0001-b.md')).toEqual([
      'docs/adr: 0001 is used by 0001-a.md and 0001-b.md',
    ]))
  it('fails an ADR missing from the index', () =>
    expect(adrProblems(['0001-a.md'], '')).toEqual(['docs/adr/README.md does not list 0001-a.md']))
})

describe('liveTables', () => {
  it('follows create, rename and drop in order', () =>
    expect(
      liveTables([
        'create table public.a (id int);\nCREATE TABLE IF NOT EXISTS public.b (id int);',
        'alter table public.a rename to c;\ndrop table public.b;',
      ]),
    ).toEqual(['c']))
})
