import { afterEach, describe, expect, it, vi } from 'vitest'
import { getMember, saveLocale } from '@/features/access/services/member-service'
import { errorCodes } from '@/server/result'

const SQL = 'select "members"."display_name" from public.members where id = $1 -- permission denied for table members'
const failure = { data: null, error: { code: '42501', message: SQL } }

// A client whose every query fails with a raw database error.
function failing() {
  const chain: Record<string, unknown> = {}
  for (const m of ['select', 'update', 'eq']) chain[m] = () => chain
  chain.maybeSingle = async () => failure
  chain.then = (resolve: (v: unknown) => void) => resolve(failure)
  return { from: () => chain } as never
}

afterEach(() => vi.restoreAllMocks())

describe('member service errors (E08-REQ-18.3)', () => {
  it('returns a registry code and no SQL text, and logs the raw error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const result of [await getMember(failing(), 'm1'), await saveLocale(failing(), 'm1', 'en')]) {
      expect(result.success).toBe(false)
      if (!result.success) expect(errorCodes).toContain(result.error)
      expect(JSON.stringify(result)).not.toMatch(/select|members|permission/)
    }
    expect(log).toHaveBeenCalled()
  })
})
