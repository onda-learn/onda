import { expect, test, vi } from 'vitest'
import { supabaseSettings } from '../supabase.ts'

test('reads the address and the anonymous key', () => {
  expect(supabaseSettings({ SUPABASE_URL: 'http://x', SUPABASE_ANON_KEY: 'k' })).toEqual({ url: 'http://x', anonKey: 'k' })
})

test('E12-REQ-04: a missing address names SUPABASE_URL', () => {
  expect(() => supabaseSettings({ SUPABASE_ANON_KEY: 'k' })).toThrow(/SUPABASE_URL/)
})

test('E12-REQ-04: a missing key names SUPABASE_ANON_KEY', () => {
  expect(() => supabaseSettings({ SUPABASE_URL: 'http://x' })).toThrow(/SUPABASE_ANON_KEY/)
})

test('the old public names are not read', () => {
  expect(() => supabaseSettings({ ['NEXT_PUBLIC_' + 'SUPABASE_URL']: 'http://x', ['NEXT_PUBLIC_' + 'SUPABASE_ANON_KEY']: 'k' })).toThrow(/SUPABASE_URL/)
})

test('E12-REQ-04: the server refuses to start without the settings', async () => {
  const { register } = await import('../../../instrumentation.ts')
  vi.stubEnv('SUPABASE_URL', '')
  vi.stubEnv('NEXT_PHASE', '')
  expect(() => register()).toThrow(/SUPABASE_URL/)
  vi.stubEnv('NEXT_PHASE', 'phase-production-build')
  expect(() => register()).not.toThrow()
  vi.unstubAllEnvs()
})
