import { expect, it, vi } from 'vitest'
import Page from '../page'

const openLesson = vi.hoisted(() => vi.fn())
vi.mock('@/features/learning/services/open-lesson', () => ({ openLesson }))
vi.mock('@/features/learning/components/lesson-failure', () => ({ lessonFailure: () => null }))
vi.mock('@/features/access/components/member-page', () => ({
  memberPage: (render: (member: object) => unknown) => render({ client: {}, memberId: 'me' }),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
}))

it.each([
  ['a new lesson at its first step', [], 1],
  ['a started lesson at its saved position', ['1'], 2],
  ['a finished lesson at its first step, to learn it again', ['1', '2'], 1],
])('opens %s', async (_, completed, position) => {
  openLesson.mockResolvedValue({ success: true, data: { activities: [{ id: '1' }, { id: '2' }], completed } })
  await expect(Page({ params: Promise.resolve({ lessonId: 'a' }) })).rejects.toThrow(`redirect /lessons/a/${position}`)
})
