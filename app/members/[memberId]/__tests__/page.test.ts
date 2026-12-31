import { beforeEach, expect, it, vi } from 'vitest'
import { Unavailable } from '@/features/access/components/unavailable'
import { MemberNotFound } from '@/features/ocean/components/visit-ocean-view'
import Page from '../page'

const getMemberOcean = vi.hoisted(() => vi.fn())
vi.mock('@/features/ocean/services/member-reads', () => ({ getMemberOcean }))
vi.mock('@/features/access/components/member-page', () => ({
  memberPage: (render: (member: object) => unknown) => render({ client: {}, memberId: 'me' }),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
}))

const open = (memberId: string) => Page({ params: Promise.resolve({ memberId }) })
beforeEach(() => vi.clearAllMocks())

it('sends the own id to My Ocean without a read', async () => {
  await expect(open('me')).rejects.toThrow('redirect /ocean')
  expect(getMemberOcean).not.toHaveBeenCalled()
})

it('answers not found for a member who cannot be visited', async () => {
  getMemberOcean.mockResolvedValue({ success: false, error: 'not_found' })
  expect(await open('gone')).toMatchObject({ props: { children: { type: MemberNotFound } } })
})

it('shows the unavailable notice when the read fails', async () => {
  getMemberOcean.mockResolvedValue({ success: false, error: 'unavailable' })
  expect(await open('other')).toMatchObject({ type: Unavailable })
})
