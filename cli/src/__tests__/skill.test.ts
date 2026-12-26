import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { installSkill } from '../skill.ts'

let root: string
let source: string
let home: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'onda-skill-'))
  source = join(root, 'source')
  home = join(root, 'home')
  mkdirSync(join(source, 'reference'), { recursive: true })
  mkdirSync(home)
  writeFileSync(join(source, 'SKILL.md'), '---\nname: onda\ndescription: fixture\n---\nnew\n')
  writeFileSync(join(source, 'reference', 'a.md'), 'a')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const read = (...path: string[]) => readFileSync(join(...path), 'utf8')

describe('installSkill', () => {
  it('writes to the shared agents folder only, without a Claude folder', () => {
    const paths = installSkill({ source, home })
    expect(paths).toEqual([join(home, '.agents', 'skills', 'onda')])
    expect(read(paths[0]!, 'reference', 'a.md')).toBe('a')
    expect(existsSync(join(home, '.claude'))).toBe(false)
  })

  it('also writes to the Claude folder when it exists', () => {
    mkdirSync(join(home, '.claude'))
    const paths = installSkill({ source, home })
    expect(paths).toHaveLength(2)
    expect(read(home, '.claude', 'skills', 'onda', 'SKILL.md')).toContain('name: onda')
  })

  it('writes only the named folder', () => {
    mkdirSync(join(home, '.claude'))
    const dir = join(root, 'elsewhere')
    expect(installSkill({ source, home, dir })).toEqual([join(dir, 'onda')])
    expect(existsSync(join(home, '.agents'))).toBe(false)
  })

  it('replaces an older copy of its own', () => {
    const [target] = installSkill({ source, home })
    writeFileSync(join(target!, 'stale.md'), 'old')
    installSkill({ source, home })
    expect(existsSync(join(target!, 'stale.md'))).toBe(false)
  })

  it('refuses a folder it did not write, and changes nothing', () => {
    mkdirSync(join(home, '.claude', 'skills', 'onda'), { recursive: true })
    writeFileSync(join(home, '.claude', 'skills', 'onda', 'SKILL.md'), '---\nname: other\n---\nname: onda\n')
    expect(() => installSkill({ source, home })).toThrow(/not written by/)
    expect(existsSync(join(home, '.agents'))).toBe(false)
  })
})
