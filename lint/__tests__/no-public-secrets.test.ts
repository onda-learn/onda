import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

// E01-REQ-24.5: no service key reaches the browser.

test('no NEXT_PUBLIC_ name looks like a secret', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\0')
    .filter((f) => /\.(ts|tsx|js|mjs)$|(^|\/)\.env\.example$|^Dockerfile$/.test(f) && existsSync(f))
  const bad = files.flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/NEXT_PUBLIC_\w+/g)]
      .map((m) => m[0])
      .filter((n) => /SERVICE|SECRET|ROLE|PRIVATE|PASSWORD|TOKEN/.test(n))
      .map((n) => `${f}: ${n}`),
  )
  expect(bad).toEqual([])
})

const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]))

// Runs after a build with the key in the environment; test:e2e does both.
test.skipIf(!key || !existsSync('.next/static'))('the service key is not in .next/static', () => {
  const hits = walk('.next/static').filter((f) => readFileSync(f, 'utf8').includes(key!))
  expect(hits).toEqual([])
})
