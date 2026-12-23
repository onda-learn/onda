import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  draftLesson,
  errorCode,
  lessonTree,
  only,
  publish,
  readers,
  stored,
  updaters,
  videoContent,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lesson_activities'
const passages = [
  { start: 0, text: 'Welcome.' },
  { start: 6.5, text: 'An open question starts with what or how.' },
]
const videoRow = (lessonId: string, extra: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  lesson_id: lessonId,
  kind: 'video',
  position: 1,
  content: videoContent,
  ...extra,
})
const setTranscript = (id: string, transcript: unknown) =>
  c.member.client.from(table).update({ transcript }).eq('id', id)

describe('lesson_activities.transcript: column', () => {
  it('lets the author store passages on a Video, on insert and on update', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const row = videoRow(lessonId, { transcript: passages })
    expect(await errorCode(c.member.client.from(table).insert(row))).toBeNull()
    expect((await stored(table, { id: row.id }))?.transcript).toEqual(passages)
    const next = [{ start: 1, text: 'Changed.' }]
    expect(await errorCode(setTranscript(row.id, next))).toBeNull()
    expect((await stored(table, { id: row.id }))?.transcript).toEqual(next)
  })

  it('leaves a Video without a transcript by default, and lets it be cleared', async () => {
    const { videoId } = await lessonTree({ authorId: c.member.id })
    expect((await stored(table, { id: videoId }))?.transcript).toBeNull()
    expect(await errorCode(setTranscript(videoId, passages))).toBeNull()
    expect(await errorCode(setTranscript(videoId, null))).toBeNull()
    expect((await stored(table, { id: videoId }))?.transcript).toBeNull()
  })

  it('refuses a transcript on a Quiz', async () => {
    const { quizId, videoId } = await lessonTree({ authorId: c.member.id })
    expect(await errorCode(setTranscript(quizId, passages))).toBe('23514')
    expect(await errorCode(setTranscript(videoId, passages))).toBeNull()
  })

  it('refuses passages that do not rise, a value that is not an array, and passages of the wrong shape', async () => {
    const { videoId } = await lessonTree({ authorId: c.member.id })
    const bad = [
      [
        { start: 5, text: 'b' },
        { start: 2, text: 'a' },
      ],
      [
        { start: 2, text: 'a' },
        { start: 2, text: 'b' },
      ],
      [{ start: -1, text: 'a' }],
      { start: 0, text: 'a' },
      'text',
      [{ start: '0', text: 'a' }],
      [{ start: 0 }],
      [{ start: 0, text: 3 }],
      ['a'],
    ]
    for (const value of bad) expect(await errorCode(setTranscript(videoId, value)), JSON.stringify(value)).toBe('23514')
    expect((await stored(table, { id: videoId }))?.transcript).toBeNull()
    expect(await errorCode(setTranscript(videoId, []))).toBeNull()
  })

  it('refuses a transcript over 256 KiB and accepts one under it', async () => {
    const { videoId } = await lessonTree({ authorId: c.member.id })
    expect(await errorCode(setTranscript(videoId, [{ start: 0, text: 'x'.repeat(256 * 1024) }]))).toBe('23514')
    expect(await errorCode(setTranscript(videoId, [{ start: 0, text: 'x'.repeat(250 * 1024) }]))).toBeNull()
  })
})

describe('lesson_activities.transcript: follows the lesson', () => {
  it('lets only the author change it, and only while the lesson is a draft', async () => {
    const patch = { transcript: passages }
    expect(
      await updaters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).videoId }), patch),
    ).toEqual(only('member'))
    const published = async () => ({
      id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).videoId,
    })
    expect(await updaters(c, table, published, patch)).toEqual(only())
  })

  it('shows it to active members of a published lesson and to no one but the author of a draft', async () => {
    const draft = await lessonTree({ authorId: c.member.id })
    const live = await lessonTree({ authorId: c.member.id })
    await c.member.client.from(table).update({ transcript: passages }).in('id', [draft.videoId, live.videoId])
    await publish(live.lessonId, c.admin.id)

    for (const [who, caller] of Object.entries(c) as [keyof Callers, Callers[keyof Callers]][]) {
      const { data } = await caller.client.from(table).select('transcript').eq('id', live.videoId)
      expect(data?.[0]?.transcript ?? null, `${who} on published`).toEqual(activeMembers[who] ? passages : null)
    }
    expect(await readers(c, table, { id: draft.videoId })).toEqual(only('member'))
    const asOther = await c.other.client.from(table).select('transcript').eq('id', draft.videoId)
    expect(asOther.data).toEqual([])
  })
})
