import { expect, it, vi } from 'vitest'
import { completeFirstRun } from '@/features/access/services/member-service'

// The one row the member reads and writes.
function fakeClient(locale: string | null) {
  const update = vi.fn(() => ({ eq: () => ({ select: async () => ({ data: [{ id: 'm1' }], error: null }) }) }))
  const select = () => ({ eq: () => ({ maybeSingle: async () => ({ data: { locale }, error: null }) }) })
  return { client: { from: () => ({ select, update }) } as never, update }
}

const input = { displayName: 'Lan', nickname: null }

it.each([
  ['saves the visitor language when the member has none', null, 'en', { locale: 'en' }],
  ['never overwrites a saved language', 'vi', 'en', {}],
  ['saves no language without a visitor choice', null, undefined, {}],
] as const)('%s', async (_, saved, visitor, extra) => {
  const { client, update } = fakeClient(saved)
  expect((await completeFirstRun(client, 'm1', input, visitor)).success).toBe(true)
  expect(update).toHaveBeenCalledWith({ display_name: 'Lan', nickname: null, avatar: undefined, ...extra })
})
