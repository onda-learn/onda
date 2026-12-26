import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { version } from '../version.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

describe('package', () => {
  it('reports the version it is published as', () => {
    expect(version).toBe(JSON.parse(read('../../package.json')).version)
  })
})
