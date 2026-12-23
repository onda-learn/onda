import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// E12-REQ-31: .env.example is the settings reference, so it names every setting the code reads.
test('.env.example lists every setting the code reads', () => {
  const listed = readFileSync('.env.example', 'utf8')
  const code = execFileSync('git', ['ls-files', '-z', 'server', 'app', 'features', 'proxy.ts', 'instrumentation.ts'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('__'))
  const names = new Set(
    code.flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(/\b(?:ONDA|SUPABASE|DATABASE)_[A-Z0-9_]+\b/g)].map((m) => m[0]),
    ),
  )
  expect([...names].filter((n) => !new RegExp(`^${n}=`, 'm').test(listed))).toEqual([])
})
