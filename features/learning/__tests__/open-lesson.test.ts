import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openLesson } from '@/features/learning/services/open-lesson'
import { getLessonView } from '@/features/learning/services/lesson-reads'

vi.mock('@/features/learning/services/lesson-reads', () => ({ getLessonView: vi.fn() }))

const read = vi.mocked(getLessonView)
const found = { success: true as const, data: { id: 'l' } as never }
const missing = { success: false as const, error: 'not_found' as const }
const rpc = vi.fn()
const client = { rpc } as never

beforeEach(() => {
  vi.resetAllMocks()
  rpc.mockResolvedValue({ error: null })
})

describe('openLesson', () => {
  it('does not accept when the first read succeeds', async () => {
    read.mockResolvedValue(found)
    expect(await openLesson(client, 'm', 'l')).toBe(found)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('accepts the share once and reads again', async () => {
    read.mockResolvedValueOnce(missing).mockResolvedValueOnce(found)
    expect(await openLesson(client, 'm', 'l')).toBe(found)
    expect(rpc).toHaveBeenCalledExactlyOnceWith('accept_lesson_share', { p_lesson: 'l' })
  })

  it.each(['ON040', 'ON022'])('stays not found when the accept is refused with %s', async (code) => {
    read.mockResolvedValue(missing)
    rpc.mockResolvedValue({ error: { code, message: 'refused' } })
    expect(await openLesson(client, 'm', 'l')).toBe(missing)
    expect(read).toHaveBeenCalledTimes(1)
  })
})
