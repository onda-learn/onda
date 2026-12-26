import { readFileSync } from 'node:fs'
import { describe, expect, it, vi, beforeAll } from 'vitest'
import { POST as linkRoute } from '@/app/api/v1/files/[id]/link/route'
import { POST as verifyRoute } from '@/app/api/v1/files/[id]/verify/route'
import { POST as requestRoute } from '@/app/api/v1/files/route'
import { MAX_IMAGE_BYTES } from '@/server/lessons/image-bytes'
import { saveLesson, shareOwnLesson } from '@/features/lessons/services/lesson-document'
import { saveLessonSchema } from '@/server/lessons/lesson-document'
import { videoUrl } from '@/server/privileged/lesson-videos'
import { DAILY_COVER_LIMIT, DAILY_VIDEO_LIMIT, MAX_VIDEO_BYTES } from '@/server/privileged/member-files'
import { ownFiles } from '@/server/privileged/member-files-server'
import { DAILY_IMAGE_LIMIT, lessonImageFacts } from '@/server/privileged/slide-images'
import { readObject } from '@/server/privileged/storage'
import { insert, newCaller, service, type Caller } from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

vi.mock('server-only', () => ({}))
const stack = localStack()
process.env.SUPABASE_URL = stack.url
process.env.SUPABASE_PUBLISHABLE_KEY = stack.publishableKey
process.env.SUPABASE_SECRET_KEY = stack.secretKey

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
const TEXT = Buffer.from('This is only text, whatever its name says.')

type Upload = { url: string; headers: Record<string, string>; metadata: Record<string, string>; chunkBytes: number }
type Answer = {
  success: boolean
  data?: { id: string; upload: Upload }
  error?: string
  issues?: { field: string; message: string }[]
}

const tokenOf = async (who: Caller) => (await who.client.auth.getSession()).data.session!.access_token
const post = async (who: Caller | null, body: unknown) =>
  new Request('http://onda.test/api/v1/files', {
    method: 'POST',
    headers: who ? { Authorization: `Bearer ${await tokenOf(who)}` } : {},
    body: JSON.stringify(body),
  })

const picture = { purpose: 'slide_image', filename: 'lighthouse.png', mediaType: 'image/png', sizeBytes: PNG.length }
const ask = async (who: Caller | null, over: Record<string, unknown> = {}) =>
  (await (await requestRoute(await post(who, { ...picture, ...over }))).json()) as Answer
const verify = async (who: Caller, id: string) =>
  (await (await verifyRoute(await post(who, {}), { params: Promise.resolve({ id }) })).json()) as Answer

// What the tool does with the answer: it opens a resumable upload and sends one chunk. No key and no member token.
async function open(upload: Upload, size: number) {
  const headers = { ...upload.headers, 'tus-resumable': '1.0.0' }
  const metadata = Object.entries(upload.metadata)
    .map(([key, value]) => `${key} ${Buffer.from(value).toString('base64')}`)
    .join(',')
  const created = await fetch(upload.url, {
    method: 'POST',
    headers: { ...headers, 'upload-length': String(size), 'upload-metadata': metadata },
  })
  expect(created.status).toBe(201)
  const location = new URL(created.headers.get('location')!, upload.url).href
  return (bytes: Buffer, offset = 0, signature = upload.headers) =>
    fetch(location, {
      method: 'PATCH',
      headers: {
        ...headers,
        ...signature,
        'upload-offset': String(offset),
        'content-type': 'application/offset+octet-stream',
      },
      body: new Uint8Array(bytes),
    })
}
async function send(upload: Upload, bytes: Buffer) {
  const patch = await open(upload, bytes.length)
  expect((await patch(bytes)).status).toBe(204)
}
const sent = async (who: Caller, bytes: Buffer = PNG, over: Record<string, unknown> = {}) => {
  const asked = await ask(who, over)
  expect(asked.success).toBe(true)
  await send(asked.data!.upload, bytes)
  return asked.data!
}
const rowOf = async (id: string) => (await service.from('files').select('*').eq('id', id).single()).data!
const owned = async (who: Caller, ids: string[]) => ownFiles(who.id, 'slide_image', ids)

let author: Caller
let other: Caller
beforeAll(async () => {
  ;[author, other] = await Promise.all([newCaller(), newCaller()])
})

describe('a file that a member sends', () => {
  it('takes the bytes over the signed link and is usable after its check, also on a repeat', async () => {
    const { id, upload } = await sent(author)
    expect(upload.url).toBe(`${stack.url}/storage/v1/upload/resumable/sign`)
    expect(upload.chunkBytes).toBe(6 * 1024 * 1024)
    expect(await owned(author, [id])).toEqual({ success: true, data: [] })

    expect(await verify(author, id)).toEqual({ success: true, data: { id } })
    expect(await verify(author, id)).toEqual({ success: true, data: { id } })
    expect(await rowOf(id)).toMatchObject({ status: 'verified', created_by: author.id, size_bytes: PNG.length })
    expect(await owned(author, [id, crypto.randomUUID(), 'no-id'])).toEqual({ success: true, data: [id] })
  })

  it.each([
    ['content of another type', TEXT, { sizeBytes: TEXT.length }],
    ['an image of another type than declared', PNG, { mediaType: 'image/jpeg' }],
    ['more bytes than declared', Buffer.concat([PNG, Buffer.alloc(10)]), {}],
    ['fewer bytes than declared', PNG, { sizeBytes: PNG.length + 1 }],
  ])('refuses %s, says why and keeps it out', async (_, bytes, over) => {
    const { id } = await sent(author, bytes, over)
    expect(await verify(author, id)).toMatchObject({ success: false, error: 'invalid', issues: [{ field: 'file' }] })
    expect(await rowOf(id)).toMatchObject({ status: 'pending', is_deleted: true })
    expect(await verify(author, id)).toEqual({ success: false, error: 'not_found' })
    expect(await owned(author, [id])).toEqual({ success: true, data: [] })
  })

  it('cannot be replaced after its check by an upload that was opened before', async () => {
    const { id, upload } = (await ask(author)).data!
    const second = await open(upload, PNG.length)
    await send(upload, PNG)
    expect((await verify(author, id)).success).toBe(true)
    expect((await second(Buffer.alloc(PNG.length, 1))).ok).toBe(false)
    const stored = await readObject(service, { id, purpose: 'slide_image' })
    expect(stored.success && Buffer.from(stored.data)).toEqual(PNG)
  })

  it('is not found before its bytes arrive, and can be sent then', async () => {
    const { id, upload } = (await ask(author)).data!
    expect(await verify(author, id)).toEqual({ success: false, error: 'not_found' })
    await send(upload, PNG)
    expect((await verify(author, id)).success).toBe(true)
  })

  it('is absent for every other member', async () => {
    const { id } = await sent(author)
    expect(await verify(other, id)).toEqual({ success: false, error: 'not_found' })
    expect((await verify(author, id)).success).toBe(true)
    expect(await verify(other, id)).toEqual({ success: false, error: 'not_found' })
    expect(await verify(author, crypto.randomUUID())).toEqual({ success: false, error: 'not_found' })
    expect(await verify(author, 'no-id')).toEqual({ success: false, error: 'not_found' })
    expect(await owned(other, [id])).toEqual({ success: true, data: [] })
  })

  it.each([
    ['purpose', { purpose: 'source_document' }],
    ['mediaType', { mediaType: 'image/gif' }],
    ['sizeBytes', { sizeBytes: MAX_IMAGE_BYTES + 1 }],
    ['sizeBytes', { sizeBytes: 0 }],
    ['filename', { filename: ' ' }],
  ])('is not asked for with a wrong %s', async (field, over) => {
    expect(await ask(author, over)).toMatchObject({ success: false, error: 'invalid', issues: [{ field }] })
  })

  it('needs a member, and stops at the daily limit', async () => {
    expect(await ask(null)).toEqual({ success: false, error: 'unauthenticated' })
    const busy = await newCaller()
    await service.from('files').insert(
      Array.from({ length: DAILY_IMAGE_LIMIT }, () => ({
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        created_by: busy.id,
      })),
    )
    expect(await ask(busy)).toEqual({ success: false, error: 'daily_limit' })
  })
})

const MP4 = readFileSync(new URL('../../../supabase/seed-data/sample-video.mp4', import.meta.url))
const movie = { purpose: 'video', filename: 'intro.mp4', mediaType: 'video/mp4', sizeBytes: MP4.length }
const link = async (who: Caller, id: string) =>
  (await (await linkRoute(await post(who, {}), { params: Promise.resolve({ id }) })).json()) as Answer

describe('a video that a member sends', () => {
  it('is saved as a source once verified, and plays for a member of the shared lesson', async () => {
    const facts = (contents: unknown[]) => lessonImageFacts(service, contents)
    const lessonId = (await insert('lessons', { content_language: 'en', created_by: author.id })).id as string
    const { id } = await sent(author, MP4, movie)
    const question = {
      prompt: 'Which?',
      choices: [
        { text: 'A', explanation: 'Yes.', correct: true },
        { text: 'B', explanation: 'No.', correct: false },
      ],
    }
    const save = async (version: number, file: string) =>
      saveLesson(
        author.client,
        author.id,
        lessonId,
        saveLessonSchema.parse({
          version,
          title: 'Watch',
          goal: 'Watch it',
          activities: [
            { kind: 'video', source: { file } },
            { kind: 'quiz', questions: [question] },
          ],
        }),
        { imageFacts: facts, ownFiles },
      )
    const refused = { success: false, error: 'invalid', issues: [{ field: 'activities.0.source.file' }] }
    // Before its check, as a picture, and as another member's file.
    expect(await save(1, id)).toMatchObject(refused)
    expect((await verify(author, id)).success).toBe(true)
    const theirs = await sent(other, MP4, movie)
    expect((await verify(other, theirs.id)).success).toBe(true)
    expect(await save(1, theirs.id)).toMatchObject(refused)
    const image = await sent(author)
    expect((await verify(author, image.id)).success).toBe(true)
    expect(await save(1, image.id)).toMatchObject(refused)

    expect(await save(1, id)).toEqual({ success: true, data: { version: 2, unmet: [] } })
    expect((await shareOwnLesson(author.client, author.id, lessonId, facts)).success).toBe(true)
    expect((await other.client.rpc('accept_lesson_share', { p_lesson: lessonId })).error).toBeNull()
    const activity = (
      await service.from('lesson_activities').select('id').eq('lesson_id', lessonId).eq('kind', 'video').single()
    ).data!
    const url = await videoUrl({ member: other.client, service }, other.id, activity.id)
    expect(url.success).toBe(true)
    const played = await fetch(url.success ? url.data : '')
    expect(Buffer.from(await played.arrayBuffer())).toEqual(MP4)
  })

  it.each([
    ['text', TEXT, { sizeBytes: TEXT.length }, 'The content is not of the declared type'],
    [
      'a QuickTime file',
      Buffer.concat([MP4.subarray(0, 8), Buffer.from('qt  '), MP4.subarray(12)]),
      {},
      'The content is not of the declared type',
    ],
    ['another size', MP4, { sizeBytes: MP4.length + 1 }, 'The stored size differs from the declared size'],
  ])('refuses %s, says why and removes it', async (_, bytes, over, message) => {
    const { id } = await sent(author, bytes, { ...movie, sizeBytes: bytes.length, ...over })
    expect(await verify(author, id)).toEqual({ success: false, error: 'invalid', issues: [{ field: 'file', message }] })
    expect(await rowOf(id)).toMatchObject({ status: 'pending', is_deleted: true })
    expect(await readObject(service, { id, purpose: 'video' })).toEqual({ success: false, error: 'not_found' })
  })

  it('takes a new link for the same upload, after the first chunk', async () => {
    const body = Buffer.concat([MP4, Buffer.alloc(6 * 1024 * 1024)])
    const { id, upload } = (await ask(author, { ...movie, sizeBytes: body.length })).data!
    const chunk = upload.chunkBytes
    const patch = await open(upload, body.length)
    expect((await patch(body.subarray(0, chunk))).status).toBe(204)
    expect(await verify(author, id)).toEqual({ success: false, error: 'not_found' })

    const again = await link(author, id)
    expect(again.data).toMatchObject({ id, upload: { url: upload.url, metadata: upload.metadata } })
    expect((await patch(body.subarray(chunk), chunk, again.data!.upload.headers)).status).toBe(204)
    expect(await link(author, id)).toMatchObject({ success: false, error: 'conflict' })
    expect((await verify(author, id)).success).toBe(true)
    // The answer to the check can be lost, so the tool must learn that the file has arrived.
    expect(await link(author, id)).toMatchObject({ success: false, error: 'conflict' })
  })

  it('gives a new link to nobody else, and none for a deleted or unknown file', async () => {
    const { id } = (await ask(author, movie)).data!
    expect((await link(author, id)).success).toBe(true)
    expect(await link(other, id)).toEqual({ success: false, error: 'not_found' })
    expect(await link(author, crypto.randomUUID())).toEqual({ success: false, error: 'not_found' })
    expect(await link(author, 'no-id')).toEqual({ success: false, error: 'not_found' })
    await service.from('files').update({ is_deleted: true }).eq('id', id)
    expect(await link(author, id)).toEqual({ success: false, error: 'not_found' })
    const gone = await newCaller()
    const pending = (await ask(gone, movie)).data!.id
    await service.from('members').update({ status: 'suspended' }).eq('id', gone.id)
    expect((await link(gone, pending)).success).toBe(false)
  })

  it.each([
    ['mediaType', { mediaType: 'video/quicktime' }],
    ['sizeBytes', { sizeBytes: MAX_VIDEO_BYTES + 1 }],
  ])('is not asked for with a wrong %s', async (field, over) => {
    expect(await ask(author, { ...movie, ...over })).toMatchObject({ error: 'invalid', issues: [{ field }] })
  })

  it('takes 500 MB, and stops at the daily limit', async () => {
    expect(MAX_VIDEO_BYTES).toBe(500 * 1024 * 1024)
    const busy = await newCaller()
    const rows = Array.from({ length: DAILY_VIDEO_LIMIT - 1 }, () => ({
      purpose: 'video',
      filename: 'a.mp4',
      media_type: 'video/mp4',
      size_bytes: 10,
      created_by: busy.id,
    }))
    await service.from('files').insert(rows)
    expect(DAILY_VIDEO_LIMIT).toBe(20)
    expect((await ask(busy, { ...movie, sizeBytes: MAX_VIDEO_BYTES })).success).toBe(true)
    expect(await ask(busy, movie)).toEqual({ success: false, error: 'daily_limit' })
    // Videos and pictures are counted apart.
    expect((await ask(busy)).success).toBe(true)
  })
})

describe('a course cover that a member sends', () => {
  const cover = { purpose: 'course_cover', filename: 'cover.png' }

  it('is usable as a cover, and only as a cover, once verified', async () => {
    const { id } = await sent(author, PNG, cover)
    expect(await verify(author, id)).toEqual({ success: true, data: { id } })
    expect(await rowOf(id)).toMatchObject({ purpose: 'course_cover', status: 'verified' })
    expect(await ownFiles(author.id, 'course_cover', [id])).toEqual({ success: true, data: [id] })
    expect(await owned(author, [id])).toEqual({ success: true, data: [] })
  })

  it('is checked by its bytes, and removed when they are no picture', async () => {
    const { id } = await sent(author, TEXT, { ...cover, sizeBytes: TEXT.length })
    expect(await verify(author, id)).toMatchObject({ success: false, error: 'invalid', issues: [{ field: 'file' }] })
    expect(await readObject(service, { id, purpose: 'course_cover' })).toEqual({ success: false, error: 'not_found' })
  })

  it.each([
    ['mediaType', { mediaType: 'image/gif' }],
    ['sizeBytes', { sizeBytes: MAX_IMAGE_BYTES + 1 }],
  ])('is not asked for with a wrong %s', async (field, over) => {
    expect(await ask(author, { ...cover, ...over })).toMatchObject({ error: 'invalid', issues: [{ field }] })
  })

  it('stops at its own daily limit', async () => {
    const busy = await newCaller()
    await service.from('files').insert(
      Array.from({ length: DAILY_COVER_LIMIT - 1 }, () => ({
        purpose: 'course_cover',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        created_by: busy.id,
      })),
    )
    expect(DAILY_COVER_LIMIT).toBe(20)
    expect((await ask(busy, { ...cover, sizeBytes: MAX_IMAGE_BYTES })).success).toBe(true)
    expect(await ask(busy, cover)).toEqual({ success: false, error: 'daily_limit' })
    expect((await ask(busy)).success).toBe(true)
  })
})
