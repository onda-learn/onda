import { type } from 'node:os'
import { describe, expect, it } from 'vitest'
import { deviceName } from '../device.ts'

describe('deviceName', () => {
  it.each([
    ['darwin', 'macOS'],
    ['win32', 'Windows'],
    ['linux', 'Linux'],
    ['freebsd', type()],
  ] as const)('names the system of %s', (platform, system) => {
    expect(deviceName('studio', platform)).toBe(`studio (${system})`)
  })

  it('drops a trailing .local, control and format characters and outer spaces', () => {
    expect(deviceName(' La\u0007n\u202es-Mac.local', 'darwin')).toBe('Lans-Mac (macOS)')
  })

  it.each(['\u3164', '\u115f', '\u2800', '\ufe0f'])('drops the invisible character %j', (invisible) => {
    expect(deviceName(`${invisible}stu${invisible}dio`, 'linux')).toBe('studio (Linux)')
    expect(deviceName(invisible, 'linux')).toBe('Linux')
  })

  it('cuts the hostname to 80 code points', () => {
    expect(deviceName('𝔸'.repeat(90), 'linux')).toBe(`${'𝔸'.repeat(80)} (Linux)`)
  })

  it.each(['', '.local', ' \u0000 '])('uses only the system when nothing is left of %j', (hostname) => {
    expect(deviceName(hostname, 'linux')).toBe('Linux')
  })
})
