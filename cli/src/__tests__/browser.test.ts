import { describe, expect, it } from 'vitest'
import { browserCommand } from '../browser.ts'

const url = 'https://onda.example.com/pair?a=1&b=2'

describe('browserCommand', () => {
  it.each([
    ['darwin', ['open', [url]]],
    ['win32', ['rundll32', ['url.dll,FileProtocolHandler', url]]],
    ['linux', ['xdg-open', [url]]],
  ] as const)('opens on %s without a shell', (platform, command) => {
    expect(browserCommand(platform, url)).toEqual(command)
  })
})
