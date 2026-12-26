import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterAll, describe, expect, it } from 'vitest'
import { readInput } from '../input.ts'

const folder = mkdtempSync(join(tmpdir(), 'onda-input-'))
writeFileSync(join(folder, 'intro.srt'), 'Xin chào\n')
writeFileSync(join(folder, 'body.json'), '{"title":"a","list":[{"transcript":{"$file":"intro.srt"}}]}')
writeFileSync(join(folder, 'bad.json'), '{')
afterAll(() => rmSync(folder, { recursive: true, force: true }))

const stdin = (text: string) => Readable.from([Buffer.from(text)])

describe('readInput', () => {
  it('reads a file and replaces $file from its folder', async () => {
    await expect(readInput(join(folder, 'body.json'), stdin(''))).resolves.toEqual({
      title: 'a',
      list: [{ transcript: 'Xin chào\n' }],
    })
  })

  it('reads standard input and replaces $file from the working folder', async () => {
    await expect(readInput('-', stdin('{"a":{"$file":"intro.srt"}}'), folder)).resolves.toEqual({ a: 'Xin chào\n' })
  })

  it('leaves an object with more than $file alone', async () => {
    const value = { $file: 'intro.srt', other: 1 }
    await expect(readInput('-', stdin(JSON.stringify(value)), folder)).resolves.toEqual(value)
  })

  it.each([join(folder, 'bad.json'), join(folder, 'none.json')])('refuses %s', async (source) => {
    await expect(readInput(source, stdin(''))).rejects.toMatchObject({ exit: 1, body: { error: 'invalid' } })
  })

  it('refuses a $file that is missing', async () => {
    await expect(readInput('-', stdin('{"$file":"none.srt"}'), folder)).rejects.toMatchObject({ exit: 1 })
  })
})
