import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  draftLesson,
  errorCode,
  insert,
  service,
  share,
  stored,
  videoContent,
  type Callers,
  type Caller,
} from '@/tests/support/onda-db'

// A member's token reaches PostgREST, so the database itself keeps a member from naming a file that is not theirs.

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const file = async (owner: string | null, purpose: 'video' | 'slide_image' = 'video', verified = true) =>
  (
    await insert('files', {
      purpose,
      filename: 'a.bin',
      media_type: purpose === 'video' ? 'video/mp4' : 'image/png',
      size_bytes: 10,
      created_by: owner,
      ...(verified ? { status: 'verified', verified_at: new Date().toISOString() } : {}),
    })
  ).id as string

const slidesOf = (fileId: unknown) => ({ slides: [{ layout: 'image', image: { file_id: fileId, alt: 'A' } }] })
const draft = () => draftLesson({ created_by: c.member.id })

const add = (who: Caller, lessonId: string, extra: Record<string, unknown>, id = crypto.randomUUID()) =>
  errorCode(
    who.client.from('lesson_activities').insert({ id, lesson_id: lessonId, position: 1, kind: 'video', ...extra }),
  )
const change = (who: Caller, id: string, patch: Record<string, unknown>) =>
  errorCode(who.client.from('lesson_activities').update(patch).eq('id', id))

describe('a member writing an activity', () => {
  it('names only an own verified video', async () => {
    const lessonId = await draft()
    const [foreign, unverified, own, picture] = await Promise.all([
      file(c.other.id),
      file(c.member.id, 'video', false),
      file(c.member.id),
      file(c.member.id, 'slide_image'),
    ])
    for (const file_id of [foreign, unverified, picture, crypto.randomUUID()])
      expect(await add(c.member, lessonId, { file_id, content: videoContent })).toBe('ON031')
    const id = crypto.randomUUID()
    expect(await add(c.member, lessonId, { file_id: own, content: videoContent }, id)).toBeNull()
    expect(await change(c.member, id, { file_id: foreign })).toBe('ON031')
    expect(await change(c.member, id, { file_id: unverified })).toBe('ON031')
    expect(await stored('lesson_activities', { id })).toMatchObject({ file_id: own })
  })

  it('names only an own picture in a slide', async () => {
    const lessonId = await draft()
    const [foreign, own] = await Promise.all([file(c.other.id, 'slide_image'), file(c.member.id, 'slide_image')])
    for (const bad of [foreign, 'not-a-uuid', 7, null])
      expect(await add(c.member, lessonId, { kind: 'slides', content: slidesOf(bad) })).toBe('ON031')
    const id = crypto.randomUUID()
    expect(await add(c.member, lessonId, { kind: 'slides', content: slidesOf(own) }, id)).toBeNull()
    expect(await change(c.member, id, { content: slidesOf(foreign) })).toBe('ON031')
    // Content that is no slides object names no file.
    for (const content of [{}, { slides: 'x' }, { slides: [1, { image: 'x' }] }])
      expect(await change(c.member, id, { content })).toBeNull()
  })

  it('keeps a file that a lesson of theirs already holds, and the service role writes any', async () => {
    const lessonId = await draft()
    const [video, picture] = await Promise.all([file(null), file(null, 'slide_image')])
    const videoId = crypto.randomUUID()
    const deckId = crypto.randomUUID()
    await insert('lesson_activities', {
      id: videoId,
      lesson_id: lessonId,
      kind: 'video',
      position: 1,
      file_id: video,
      content: videoContent,
    })
    await insert('lesson_activities', {
      id: deckId,
      lesson_id: lessonId,
      kind: 'slides',
      position: 2,
      content: slidesOf(picture),
    })
    expect(await change(c.member, videoId, { file_id: video, content: videoContent })).toBeNull()
    expect(await change(c.member, deckId, { content: slidesOf(picture) })).toBeNull()
    const second = await draft()
    expect(await add(c.member, second, { file_id: video, content: videoContent })).toBeNull()
    expect(await add(c.member, await draft(), { kind: 'slides', content: slidesOf(picture) })).toBeNull()

    // A copy holds the operator's files too.
    await share(lessonId)
    const { data, error } = await c.member.client.rpc('copy_lesson', { p_lesson: lessonId })
    expect(error).toBeNull()
    const { data: copied } = await service.from('lesson_activities').select('file_id').eq('lesson_id', data)
    expect(copied!.map((a) => a.file_id)).toContain(video)
  })
})

describe('save_lesson_document called directly', () => {
  it('refuses a file of another member', async () => {
    const lessonId = await draft()
    const [video, picture] = await Promise.all([file(c.other.id), file(c.other.id, 'slide_image')])
    for (const activity of [
      { kind: 'video', file_id: video, content: videoContent },
      { kind: 'slides', content: slidesOf(picture) },
    ]) {
      const code = await errorCode(
        c.member.client.rpc('save_lesson_document', {
          p_lesson_id: lessonId,
          p_version: 1,
          p_document: { activities: [{ id: crypto.randomUUID(), ...activity }] },
        }),
      )
      expect(code).toBe('ON031')
    }
    expect(await stored('lessons', { id: lessonId })).toMatchObject({ version: 1 })
  })
})
