import { beforeAll, describe, expect, it } from 'vitest'
import { getCaptions } from '@/features/learning/services/caption-reads'
import { callers, lessonTree, newCaptions, publish, update, type Callers } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const transcript = [{ start: 0, text: 'Hello.' }]
const vi = [{ start: 0, text: 'Xin chào.' }]
const none = { lessonLanguage: '', tracks: [] }

describe('getCaptions', () => {
  it('gives the transcript as the lesson-language track, then the added languages', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await update('lesson_activities', { id: t.videoId }, { transcript })
    await newCaptions(t, 'vi', vi)
    await newCaptions(t, 'fr', vi)
    await publish(t.lessonId, c.admin.id)
    expect(await getCaptions(c.other.client, t.videoId)).toEqual({
      lessonLanguage: 'en',
      tracks: [
        { language: 'en', passages: transcript },
        { language: 'fr', passages: vi },
        { language: 'vi', passages: vi },
      ],
    })
  })

  it('gives no track for a Video with neither', async () => {
    const t = await lessonTree({ publishedBy: c.admin.id })
    expect(await getCaptions(c.member.client, t.videoId)).toEqual({ lessonLanguage: 'en', tracks: [] })
  })

  it('gives nothing of a draft to anyone but its author, and nothing to a suspended member', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    await newCaptions(t, 'vi', vi)
    expect((await getCaptions(c.member.client, t.videoId)).tracks).toHaveLength(1)
    for (const who of [c.other, c.admin, c.suspended]) expect(await getCaptions(who.client, t.videoId)).toEqual(none)
    await publish(t.lessonId, c.admin.id)
    expect(await getCaptions(c.suspended.client, t.videoId)).toEqual(none)
    expect((await getCaptions(c.other.client, t.videoId)).tracks).toHaveLength(1)
  })
})
