import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { draftLesson, insert, newCaller, service, share, update, type Caller } from '@/tests/support/onda-db'
import { videoUrl, VIDEO_URL_SECONDS } from '@/server/privileged/lesson-videos'
import { storeObject } from '@/server/privileged/storage'

const MP4 = new Uint8Array(readFileSync(new URL('../../../supabase/seed-data/sample-video.mp4', import.meta.url)))
let author: Caller
let other: Caller
let suspended: Caller
beforeAll(async () => {
  ;[author, other, suspended] = await Promise.all([newCaller(), newCaller(), newCaller({ status: 'suspended' })])
})

// A kept file row of the given kind; its object is stored when `object` is true.
async function file(over: Record<string, unknown> = {}, object = true) {
  const row = {
    purpose: 'video',
    filename: 'a.mp4',
    media_type: 'video/mp4',
    size_bytes: MP4.length,
    status: 'verified',
    verified_at: new Date().toISOString(),
    ...over,
  }
  const id = (await insert('files', row)).id as string
  if (object) await storeObject(service, { id, purpose: row.purpose as 'video' }, MP4, 'video/mp4')
  return id
}
const lessonWith = async (content: unknown, fileId: string | null) => {
  const lessonId = await draftLesson({ created_by: author.id })
  const activityId = (
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, file_id: fileId, content })
  ).id as string
  return { lessonId, activityId }
}
const upload = { source: 'upload' }
const url = (who: Caller, activityId: string) => videoUrl({ member: who.client, service }, who.id, activityId)

describe('signing a lesson video (ADR-0003, ADR-0013)', () => {
  it('signs for the author of a draft and for a member who accepted the share; the link serves the video and a Range', async () => {
    const { lessonId, activityId } = await lessonWith(upload, await file())
    const mine = await url(author, activityId)
    expect(mine.success).toBe(true)
    const res = await fetch(mine.success ? mine.data : '')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('video/mp4')
    expect((await res.arrayBuffer()).byteLength).toBe(MP4.length)
    const part = await fetch(mine.success ? mine.data : '', { headers: { Range: 'bytes=0-99' } })
    expect(part.status).toBe(206)
    expect((await part.arrayBuffer()).byteLength).toBe(100)
    await share(lessonId)
    expect(await url(other, activityId)).toEqual({ success: false, error: 'not_found' })
    expect((await other.client.rpc('accept_lesson_share', { p_lesson: lessonId })).error).toBeNull()
    expect((await url(other, activityId)).success).toBe(true)
  })

  it('signs nothing for a member who may not read the lesson, who is not active, or for a deleted lesson', async () => {
    const { lessonId, activityId } = await lessonWith(upload, await file())
    expect(await url(other, activityId)).toEqual({ success: false, error: 'not_found' })
    expect(await url(suspended, activityId)).toEqual({ success: false, error: 'forbidden' })
    expect(await url(author, crypto.randomUUID())).toEqual({ success: false, error: 'not_found' })
    await share(lessonId)
    expect((await other.client.rpc('accept_lesson_share', { p_lesson: lessonId })).error).toBeNull()
    await update('lessons', { id: lessonId }, { is_deleted: true })
    expect(await url(author, activityId)).toEqual({ success: false, error: 'not_found' })
    expect(await url(other, activityId)).toEqual({ success: false, error: 'not_found' })
  })

  it('signs nothing for a file that is pending, deleted, of another purpose, or without an object', async () => {
    const bad = [
      await file({ status: 'pending', verified_at: null }),
      await file({ is_deleted: true, deleted_at: new Date().toISOString() }),
      await file({ purpose: 'source_document' }),
      await file({}, false),
    ]
    for (const id of bad)
      expect(await url(author, (await lessonWith(upload, id)).activityId)).toEqual({
        success: false,
        error: 'not_found',
      })
  })

  it('signs nothing for a link video, or an upload with no file', async () => {
    const link = await lessonWith(
      { source: 'link', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', provider: 'youtube' },
      null,
    )
    expect(await url(author, link.activityId)).toEqual({ success: false, error: 'not_found' })
    expect(await url(author, (await lessonWith(upload, null)).activityId)).toEqual({
      success: false,
      error: 'not_found',
    })
  })

  it('keeps the link for an hour', () => {
    expect(VIDEO_URL_SECONDS).toBe(3600)
  })
})
