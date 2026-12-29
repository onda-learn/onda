import { beforeEach, expect, it, vi } from 'vitest'
import Page from '../page'

const openLesson = vi.hoisted(() => vi.fn())
vi.mock('server-only', () => ({}))
vi.mock('@/features/learning/services/open-lesson', () => ({ openLesson }))
vi.mock('@/features/learning/components/lesson-failure', () => ({ lessonFailure: (error: string) => error }))
vi.mock('@/features/access/components/member-page', () => ({
  memberPage: (render: (member: object) => unknown) => render({ client: {}, memberId: 'me' }),
}))
vi.mock('@/features/companion/services/may-for-lesson', () => ({ mayForLesson: async () => null }))
vi.mock('@/features/companion/components/may-provider', () => ({ MayProvider: () => null }))
vi.mock('@/server/privileged/lesson-videos-server', () => ({ videoUrlOfActivity: vi.fn() }))
vi.mock('next-intl/server', () => ({ getTranslations: async () => (key: string) => key }))
vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
}))

const open = (position: string) =>
  Page({ params: Promise.resolve({ lessonId: 'a', position }), searchParams: Promise.resolve({}) })
const opened = (ids: string[], completed: string[]) =>
  openLesson.mockResolvedValue({ success: true, data: { activities: ids.map((id) => ({ id })), completed } })

beforeEach(() => vi.clearAllMocks())

// An update can remove steps while a learner is on one of them.
it('opens the next open step for a place past the end of the lesson', async () => {
  opened(['1', '2', '3'], ['1', '3'])
  await expect(open('4')).rejects.toThrow('redirect /lessons/a/2')
})

it('opens the summary for a place past the end of a finished lesson', async () => {
  opened(['1', '2'], ['1', '2'])
  await expect(open('3')).rejects.toThrow('redirect /lessons/a/summary')
})

it('says that a lesson with no steps, or a place that is no number, is not there', async () => {
  opened([], [])
  expect(await open('1')).toBe('not_found')
  opened(['1'], [])
  expect(await open('x')).toBe('not_found')
  expect(await open('0')).toBe('not_found')
})
