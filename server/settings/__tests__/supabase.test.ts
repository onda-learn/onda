import { expect, test, vi } from 'vitest'
import { supabaseSettings } from '../supabase.ts'

test('reads the address and the publishable key', () => {
  expect(supabaseSettings({ SUPABASE_URL: 'http://x', SUPABASE_PUBLISHABLE_KEY: 'k' })).toEqual({
    url: 'http://x',
    publishableKey: 'k',
  })
})

test('E12-REQ-04: a missing address names SUPABASE_URL', () => {
  expect(() => supabaseSettings({ SUPABASE_PUBLISHABLE_KEY: 'k' })).toThrow(/SUPABASE_URL/)
})

test('E12-REQ-04: a missing key names SUPABASE_PUBLISHABLE_KEY', () => {
  expect(() => supabaseSettings({ SUPABASE_URL: 'http://x' })).toThrow(/SUPABASE_PUBLISHABLE_KEY/)
})

test('the old public names are not read', () => {
  expect(() =>
    supabaseSettings({
      ['NEXT_PUBLIC_' + 'SUPABASE_URL']: 'http://x',
      ['NEXT_PUBLIC_' + 'SUPABASE_PUBLISHABLE_KEY']: 'k',
    }),
  ).toThrow(/SUPABASE_URL/)
})

test('E12-REQ-04: the server stops at start, naming the setting, but not during the build', async () => {
  const { register } = await import('../../../instrumentation.ts')
  const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  vi.stubEnv('SUPABASE_URL', '')
  vi.stubEnv('NEXT_PHASE', 'phase-production-build')
  await register()
  expect(exit).not.toHaveBeenCalled()
  vi.stubEnv('NEXT_PHASE', '')
  await register()
  expect(exit).toHaveBeenCalledWith(1)
  expect(log.mock.calls[0]![0]).toMatch(/SUPABASE_URL/)
  vi.unstubAllEnvs()
  exit.mockRestore()
  log.mockRestore()
})
