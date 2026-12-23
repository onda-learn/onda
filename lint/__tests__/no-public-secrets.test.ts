import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// E01-REQ-24.5: no service key reaches the browser.

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter(
    (f) => /\.(ts|tsx|js|mjs|ya?ml)$|(^|\/)\.env\.example$|^Dockerfile$|^CONTRIBUTING\.md$/.test(f) && existsSync(f),
  )

// E12-REQ-01: one image serves any installation, so no Supabase setting is inlined at build time (ADR-0037).
test('no build-time Supabase setting remains', () => {
  const name = 'NEXT_PUBLIC_' + 'SUPABASE'
  expect(files.filter((f) => readFileSync(f, 'utf8').includes(name))).toEqual([])
})

test('no NEXT_PUBLIC_ name looks like a secret', () => {
  const bad = files.flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/NEXT_PUBLIC_\w+/g)]
      .map((m) => m[0])
      .filter((n) => /SERVICE|SECRET|ROLE|PRIVATE|PASSWORD|TOKEN/.test(n))
      .map((n) => `${f}: ${n}`),
  )
  expect(bad).toEqual([])
})

const key = process.env.SUPABASE_SECRET_KEY
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]))

// Runs after a build with the key in the environment; test:e2e does both.
test.skipIf(!key || !existsSync('.next/static'))('the service key is not in .next/static', () => {
  const hits = walk('.next/static').filter((f) => readFileSync(f, 'utf8').includes(key!))
  expect(hits).toEqual([])
})
