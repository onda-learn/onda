import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browserCommand, openBrowser } from '../browser.ts'

const url = 'https://onda.example.com/pair?a=1&b=2'

describe('browserCommand', () => {
  it.each([
    ['darwin', ['open', [url]]],
    ['linux', ['xdg-open', [url]]],
  ] as const)('opens on %s without a shell', (platform, command) => {
    expect(browserCommand(platform, url)).toEqual(command)
  })

  // A bare name would also be found in the current folder, which may be a cloned repository.
  it.each([
    ['D:\\Win', 'D:\\Win'],
    [undefined, 'C:\\Windows'],
  ])('opens on win32 by the full path with SystemRoot %s', (root, folder) => {
    vi.stubEnv('SystemRoot', root)
    expect(browserCommand('win32', url)).toEqual([
      `${folder}\\System32\\rundll32.exe`,
      ['url.dll,FileProtocolHandler', url],
    ])
    vi.unstubAllEnvs()
  })
})

// PATH holds only this folder, so no real browser can start.
describe('openBrowser', () => {
  let folder: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'onda-opener-'))
    vi.stubEnv('PATH', folder)
    vi.stubEnv('ONDA_NO_BROWSER', '')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(folder, { recursive: true, force: true })
  })
  const install = () =>
    writeFileSync(join(folder, process.platform === 'darwin' ? 'open' : 'xdg-open'), '#!/bin/sh\n', { mode: 0o755 })

  it.skipIf(process.platform === 'win32')('says that the opener started', async () => {
    install()
    await expect(openBrowser(url)).resolves.toBe(true)
  })

  it.skipIf(process.platform === 'win32')('says that there is no opener', async () => {
    await expect(openBrowser(url)).resolves.toBe(false)
  })

  it('says no when spawn throws', async () => {
    await expect(openBrowser('a\0b')).resolves.toBe(false)
  })

  it('opens nothing when told not to', async () => {
    install()
    vi.stubEnv('ONDA_NO_BROWSER', '1')
    await expect(openBrowser(url)).resolves.toBe(false)
  })
})
