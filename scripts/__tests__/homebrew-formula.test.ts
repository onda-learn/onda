import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { formula } from '../homebrew-formula.ts'

describe('formula', () => {
  const dir = mkdtempSync(join(tmpdir(), 'onda-formula-'))
  const file = join(dir, 'onda-cli-1.2.3.tgz')
  writeFileSync(file, 'abc')
  afterAll(() => rmSync(dir, { recursive: true }))
  const text = formula('1.2.3', file)

  it('names the released file and its checksum', () => {
    expect(text).toContain('class Onda < Formula\n')
    expect(text).toContain('url "https://github.com/onda-learn/onda/releases/download/v1.2.3/onda-cli-1.2.3.tgz"\n')
    expect(text).toContain('sha256 "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"\n')
    expect(text).toContain('license :cannot_represent\n')
  })

  it('takes another address', () =>
    expect(formula('1.2.3', file, 'file:///tmp/x.tgz')).toContain('url "file:///tmp/x.tgz"\n'))

  it('runs the tool with the Node.js of Homebrew and passes every argument', () => {
    expect(text).toContain('depends_on "node"\n')
    expect(text).toContain('libexec.install Dir["*"]')
    expect(text).toContain('exec "#{formula_opt_bin("node")}/node" "#{libexec}/dist/main.js" "$@"')
  })

  it('tests that the installed tool can connect', () => {
    expect(text).toContain('#{bin}/onda commands')
    expect(text).toContain('assert_match "connect start"')
  })

  it('refuses a version that would break out of the Ruby string', () => expect(() => formula('1.2.3"', file)).toThrow())
})
