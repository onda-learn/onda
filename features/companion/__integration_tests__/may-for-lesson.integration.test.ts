import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mayForLesson } from '@/features/companion/services/may-for-lesson'
import { insert, lessonTree, newCaller, publish, update, videoContent } from '@/tests/support/onda-db'

beforeEach(() => void vi.stubEnv('ONDA_MODEL_DIALOGUE', 'scripted'))
afterEach(() => void vi.unstubAllEnvs())

describe('mayForLesson (E04-REQ-75)', () => {
  it('names the Videos that have a transcript, and sends no transcript text', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const tree = await lessonTree()
    const text = `secret-${crypto.randomUUID()}`
    await update('lesson_activities', { id: tree.videoId }, { transcript: [{ start: 0, text }] })
    const bare = (
      await insert('lesson_activities', { lesson_id: tree.lessonId, kind: 'video', position: 3, content: videoContent })
    ).id as string
    const empty = (
      await insert('lesson_activities', {
        lesson_id: tree.lessonId,
        kind: 'video',
        position: 4,
        content: videoContent,
        transcript: [],
      })
    ).id as string
    await publish(tree.lessonId, admin.id)

    const may = await mayForLesson(member.client, member.id, { id: tree.lessonId, title: 'T' })
    expect(may?.transcribed).toEqual([tree.videoId])
    expect(may?.transcribed).not.toContain(bare)
    expect(may?.transcribed).not.toContain(empty)
    expect(JSON.stringify(may)).not.toContain(text)
  })

  it('numbers only the drawn questions, in the order on screen', async () => {
    const member = await newCaller()
    const view = { id: (await lessonTree()).lessonId, title: 'T' }
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
    expect((await mayForLesson(member.client, member.id, view, [{ id: b }, { id: a }]))?.questionLabels).toEqual({
      [b]: '1/2',
      [a]: '2/2',
    })
    expect((await mayForLesson(member.client, member.id, view))?.questionLabels).toEqual({})
  })

  it('names none for a lesson the learner cannot read, and still names the Video for one who can', async () => {
    const admin = await newCaller({ is_admin: true })
    const member = await newCaller()
    const draft = await lessonTree({ authorId: admin.id })
    await update('lesson_activities', { id: draft.videoId }, { transcript: [{ start: 0, text: 'x' }] })
    const view = { id: draft.lessonId, title: 'T' }
    expect((await mayForLesson(admin.client, admin.id, view))?.transcribed).toEqual([draft.videoId])
    expect((await mayForLesson(member.client, member.id, view))?.transcribed ?? []).toEqual([])
  })
})
