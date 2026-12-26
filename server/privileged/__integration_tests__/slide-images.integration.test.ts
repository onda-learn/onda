import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { startFakeModel, type FakeModel, type FakeReply } from '@/tests/support/fake-model'
import { localStack } from '@/tests/support/stack'
import { draftLesson, insert, newCaller, newFile, service, share, type Caller } from '@/tests/support/onda-db'
import { validateLessonForPublication } from '@/server/lessons/validate-lesson-for-publication'
import { readObject, signReads } from '@/server/privileged/storage'
import {
  checkSlideImages,
  confirmSlideImageUpload,
  DAILY_IMAGE_LIMIT,
  generateSlideImage,
  lessonImageFacts,
  requestSlideImageUpload,
  slideImageUrls,
  type Deps,
  type UploadTarget,
} from '@/server/privileged/slide-images'
import { MAX_IMAGE_BYTES } from '@/server/lessons/image-bytes'

const PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
)
const TEXT = new TextEncoder().encode('This is only text, whatever its name says.')
const stack = localStack()
const DAY = 86_400_000
const T0 = new Date()
const clockAt = (days: number) => ({ now: () => new Date(T0.getTime() + days * DAY), timeZone: 'Asia/Ho_Chi_Minh' })
const deps = (who: Caller, days = 0): Deps => ({ member: who.client, service, clock: clockAt(days) })

// What the browser does with a signed target: one PUT, a form with the file as its one part.
async function upload(target: UploadTarget, bytes: Uint8Array, type = 'image/png') {
  const body = new FormData()
  body.append('cacheControl', '3600')
  body.append('', new Blob([bytes as BlobPart], { type }))
  return fetch(target.url, { method: 'PUT', body, headers: { apikey: stack.publishableKey } })
}

const rowOf = async (fileId: string) => (await service.from('files').select('*').eq('id', fileId).single()).data!
const request = async (
  who: Caller,
  over: Partial<{ filename: string; mediaType: string; sizeBytes: number }> = {},
  days = 0,
) => {
  const r = await requestSlideImageUpload(deps(who, days), who.id, {
    filename: 'lighthouse.png',
    mediaType: 'image/png',
    sizeBytes: PNG.length,
    ...over,
  })
  if (!r.success) throw new Error(`request: ${r.error}`)
  return r.data
}
// Rows made as if the member had already asked for n images today.
const imagesToday = (who: Caller, n: number) =>
  service.from('files').insert(
    Array.from({ length: n }, () => ({
      purpose: 'slide_image',
      filename: 'a.png',
      media_type: 'image/png',
      size_bytes: 10,
      created_by: who.id,
    })),
  )

let author: Caller
let other: Caller
let suspended: Caller
beforeAll(async () => {
  ;[author, other, suspended] = await Promise.all([newCaller(), newCaller(), newCaller({ status: 'suspended' })])
})

describe('uploading a slide image (E11-REQ-61)', () => {
  it('signs an upload for an active member, and keeps a pending row of theirs', async () => {
    const target = await request(author)
    expect(await rowOf(target.fileId)).toMatchObject({
      purpose: 'slide_image',
      status: 'pending',
      created_by: author.id,
      media_type: 'image/png',
      filename: 'lighthouse.png',
    })
    expect(target.bucket).toBe('slide-images')
    expect((await upload(target, PNG)).ok).toBe(true)
  })

  it('refuses a suspended member and a request that names a type or a size it does not accept', async () => {
    expect(
      await requestSlideImageUpload(deps(suspended), suspended.id, {
        filename: 'a.png',
        mediaType: 'image/png',
        sizeBytes: 10,
      }),
    ).toEqual({ success: false, error: 'forbidden' })
    for (const bad of [
      { mediaType: 'text/plain' },
      { mediaType: 'image/gif' },
      { sizeBytes: MAX_IMAGE_BYTES + 1 },
      { sizeBytes: 0 },
      { filename: ' ' },
    ]) {
      expect(
        await requestSlideImageUpload(deps(author), author.id, {
          filename: 'a.png',
          mediaType: 'image/png',
          sizeBytes: 10,
          ...bad,
        }),
      ).toEqual({ success: false, error: 'invalid' })
    }
  })

  it('verifies a PNG after the upload, and a repeat gives the same answer', async () => {
    const target = await request(author)
    expect((await upload(target, PNG)).ok).toBe(true)
    expect(await confirmSlideImageUpload(deps(author), author.id, target.fileId)).toEqual({
      success: true,
      data: { fileId: target.fileId },
    })
    expect(await rowOf(target.fileId)).toMatchObject({
      status: 'verified',
      media_type: 'image/png',
      size_bytes: PNG.length,
    })
    expect((await rowOf(target.fileId)).verified_at).not.toBeNull()
    expect(await confirmSlideImageUpload(deps(author), author.id, target.fileId)).toMatchObject({ success: true })
  })

  it('refuses a text file named .png, and removes its object and its row', async () => {
    const target = await request(author, { filename: 'notes.png', sizeBytes: TEXT.length })
    expect((await upload(target, TEXT, 'image/png')).ok).toBe(true)
    expect(await confirmSlideImageUpload(deps(author), author.id, target.fileId)).toEqual({
      success: false,
      error: 'invalid',
    })
    expect(await rowOf(target.fileId)).toMatchObject({ status: 'pending', is_deleted: true })
    expect(await readObject(service, { id: target.fileId, purpose: 'slide_image' })).toEqual({
      success: false,
      error: 'not_found',
    })
    // A refused file cannot be confirmed later.
    expect(await confirmSlideImageUpload(deps(author), author.id, target.fileId)).toEqual({
      success: false,
      error: 'not_found',
    })
  })

  it('refuses a 6 MiB file: storage does not take it, and confirm finds nothing to verify', async () => {
    const target = await request(author, { sizeBytes: 100 })
    const big = new Uint8Array(6 * 1024 * 1024)
    big.set(PNG)
    expect((await upload(target, big)).ok).toBe(false)
    expect(await confirmSlideImageUpload(deps(author), author.id, target.fileId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await rowOf(target.fileId)).toMatchObject({ status: 'pending' })
  })

  it('confirms nothing before an upload, and nothing for another member or another purpose', async () => {
    const target = await request(author)
    expect(await confirmSlideImageUpload(deps(author), author.id, target.fileId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect((await upload(target, PNG)).ok).toBe(true)
    expect(await confirmSlideImageUpload(deps(other), other.id, target.fileId)).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await confirmSlideImageUpload(deps(author), author.id, await newFile('video'))).toEqual({
      success: false,
      error: 'not_found',
    })
    expect(await rowOf(target.fileId)).toMatchObject({ status: 'pending' })
  })

  it('never gives a member the rows of `files`', async () => {
    const target = await request(author)
    expect((await author.client.from('files').select('id').eq('id', target.fileId)).data).toEqual([])
    expect(
      (
        await author.client
          .from('files')
          .insert({ purpose: 'slide_image', filename: 'a.png', media_type: 'image/png', size_bytes: 1 })
      ).error,
    ).not.toBeNull()
    // The signed token is for one path: its bucket takes no other write from a member.
    expect(
      (
        await fetch(`${stack.url}/storage/v1/object/slide-images/${crypto.randomUUID()}`, {
          method: 'POST',
          body: PNG,
          headers: {
            apikey: stack.publishableKey,
            authorization: `Bearer ${(await author.client.auth.getSession()).data.session!.access_token}`,
            'content-type': 'image/png',
          },
        })
      ).ok,
    ).toBe(false)
  })
})

describe('the daily limit (E11-REQ-64)', () => {
  it('refuses the 21st image of the day with its own error, counts uploads and generated images together, and starts again the next day', async () => {
    const who = await newCaller()
    await imagesToday(who, DAILY_IMAGE_LIMIT - 1)
    expect(
      (await requestSlideImageUpload(deps(who), who.id, { filename: 'a.png', mediaType: 'image/png', sizeBytes: 10 }))
        .success,
    ).toBe(true)
    expect(
      await requestSlideImageUpload(deps(who), who.id, { filename: 'a.png', mediaType: 'image/png', sizeBytes: 10 }),
    ).toEqual({ success: false, error: 'daily_limit' })
    // Another member is not counted, and the next day of the organization's zone counts none.
    expect(
      (
        await requestSlideImageUpload(deps(other), other.id, {
          filename: 'a.png',
          mediaType: 'image/png',
          sizeBytes: 10,
        })
      ).success,
    ).toBe(true)
    expect(
      (
        await requestSlideImageUpload(deps(who, 1), who.id, {
          filename: 'a.png',
          mediaType: 'image/png',
          sizeBytes: 10,
        })
      ).success,
    ).toBe(true)
  })
})

describe('generating a slide image (E11-REQ-62, ADR-0036)', () => {
  let fake: FakeModel
  let next: FakeReply = { imageBase64: Buffer.from(PNG).toString('base64') }
  beforeAll(async () => {
    fake = await startFakeModel(() => next)
  })
  afterAll(async () => {
    vi.unstubAllEnvs()
    await fake.close()
  })
  const configure = () => {
    vi.stubEnv('ONDA_MODEL_IMAGE', 'openai-compatible:image-model')
    vi.stubEnv('ONDA_MODEL_BASE_URL', fake.baseUrl)
    vi.stubEnv('ONDA_MODEL_API_KEY', 'not-a-real-key')
  }

  it('stores a verified file of the member, returns its id and no URL, and records the call only when asked', async () => {
    configure()
    next = { imageBase64: Buffer.from(PNG).toString('base64') }
    const calls: unknown[] = []
    const made = await generateSlideImage(
      deps(author),
      author.id,
      'A lighthouse at dawn',
      async (call) => void calls.push(call),
    )
    expect(made).toEqual({ success: true, data: { fileId: expect.any(String) } })
    if (!made.success) return
    expect(await rowOf(made.data.fileId)).toMatchObject({
      purpose: 'slide_image',
      status: 'verified',
      created_by: author.id,
      media_type: 'image/png',
      size_bytes: PNG.length,
    })
    const stored = await readObject(service, { id: made.data.fileId, purpose: 'slide_image' })
    expect(stored.success && Array.from(stored.data)).toEqual(Array.from(PNG))
    expect(calls).toEqual([
      expect.objectContaining({
        model: 'openai-compatible:image-model',
        prompt: 'A lighthouse at dawn',
        fileId: made.data.fileId,
      }),
    ])
    expect(fake.requests.at(-1)?.body).toMatchObject({ model: 'image-model', prompt: 'A lighthouse at dawn' })
    // With no recorder it still works.
    expect((await generateSlideImage(deps(author), author.id, 'Another one')).success).toBe(true)
  })

  it('refuses bytes that are not an image, and stores nothing', async () => {
    configure()
    next = { imageBase64: Buffer.from(TEXT).toString('base64') }
    const who = await newCaller()
    expect(await generateSlideImage(deps(who), who.id, 'A lighthouse')).toEqual({ success: false, error: 'invalid' })
    expect((await service.from('files').select('id').eq('created_by', who.id)).data).toEqual([])
  })

  it('refuses the 21st image of the day, and calls no model for it', async () => {
    configure()
    next = { imageBase64: Buffer.from(PNG).toString('base64') }
    const who = await newCaller()
    await imagesToday(who, DAILY_IMAGE_LIMIT - 1)
    expect((await generateSlideImage(deps(who), who.id, 'one')).success).toBe(true)
    const before = fake.requests.length
    expect(await generateSlideImage(deps(who), who.id, 'two')).toEqual({ success: false, error: 'daily_limit' })
    expect(fake.requests).toHaveLength(before)
  })

  it('has no image tool without the setting, and refuses a blank prompt and a suspended member', async () => {
    vi.stubEnv('ONDA_MODEL_IMAGE', '')
    expect(await generateSlideImage(deps(author), author.id, 'A lighthouse')).toEqual({
      success: false,
      error: 'no_model',
    })
    configure()
    expect(await generateSlideImage(deps(author), author.id, '   ')).toEqual({ success: false, error: 'invalid' })
    expect(await generateSlideImage(deps(suspended), suspended.id, 'A lighthouse')).toEqual({
      success: false,
      error: 'forbidden',
    })
  })

  it('keeps the endpoint failure in the log and gives a code', async () => {
    configure()
    next = { status: 503 }
    expect(await generateSlideImage(deps(author), author.id, 'A lighthouse')).toEqual({
      success: false,
      error: 'unavailable',
    })
  })
})

describe('the file a slide names (E11-REQ-66)', () => {
  const image = async (over: Record<string, unknown> = {}) =>
    (
      await insert('files', {
        purpose: 'slide_image',
        filename: 'a.png',
        media_type: 'image/png',
        size_bytes: 10,
        status: 'verified',
        verified_at: new Date().toISOString(),
        ...over,
      })
    ).id as string
  const slides = (...ids: string[]) => ({
    slides: ids.map((id) => ({
      id: crypto.randomUUID(),
      layout: 'image',
      image: { file_id: id, alt: 'A lighthouse' },
    })),
  })

  it('accepts a verified slide image and refuses a video, a pending file, a deleted file and a file that is not there', async () => {
    const ok = await image()
    expect(await checkSlideImages(service, slides(ok))).toEqual({ success: true, data: null })
    expect(
      await checkSlideImages(service, { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'No image' }] }),
    ).toEqual({ success: true, data: null })
    const bad = [
      await newFile('video'),
      await image({ status: 'pending', verified_at: null }),
      await image({ is_deleted: true }),
      crypto.randomUUID(),
    ]
    for (const id of bad)
      expect(await checkSlideImages(service, slides(ok, id))).toEqual({ success: false, error: 'invalid' })
  })

  it('refuses publication of a lesson whose slide names a video file', async () => {
    const video = await newFile('video')
    const content = slides(video)
    const lesson = (imageFiles: unknown) =>
      ({
        title: 'T',
        goal: 'G',
        activities: [
          { kind: 'slides' as const, content },
          { kind: 'quiz' as const, content: {}, questions: [] },
        ],
        imageFiles,
      }) as Parameters<typeof validateLessonForPublication>[0]
    const facts = await lessonImageFacts(service, [content])
    expect(facts.success && validateLessonForPublication(lesson(facts.data)).map((u) => u.rule)).toContain(
      'slide_image',
    )
    const good = await image()
    const goodFacts = await lessonImageFacts(service, [slides(good)])
    expect(goodFacts.success && goodFacts.data).toEqual([
      { id: good, purpose: 'slide_image', status: 'verified', is_deleted: false },
    ])
  })
})

describe('reading a slide image (E11-REQ-60)', () => {
  const file = async (who: Caller) => {
    const target = await request(who)
    await upload(target, PNG)
    await confirmSlideImageUpload(deps(who), who.id, target.fileId)
    return target.fileId
  }
  async function lessonWithImage(authorOf: Caller, fileId: string) {
    const lessonId = await draftLesson({ created_by: authorOf.id })
    await insert('lesson_activities', {
      lesson_id: lessonId,
      kind: 'slides',
      position: 1,
      content: {
        slides: [{ id: crypto.randomUUID(), layout: 'image', image: { file_id: fileId, alt: 'A lighthouse' } }],
      },
    })
    return lessonId
  }

  it('signs a URL for the author of a draft, that serves the image, and for a member who accepted the share', async () => {
    const id = await file(author)
    const lessonId = await lessonWithImage(author, id)
    const mine = await slideImageUrls(deps(author), author.id, lessonId)
    expect(mine.success && Object.keys(mine.data)).toEqual([id])
    const res = await fetch(mine.success ? mine.data[id]! : '')
    expect(res.status).toBe(200)
    expect(Array.from(new Uint8Array(await res.arrayBuffer()))).toEqual(Array.from(PNG))
    await share(lessonId)
    expect(await slideImageUrls(deps(other), other.id, lessonId)).toEqual({ success: false, error: 'not_found' })
    expect((await other.client.rpc('accept_lesson_share', { p_lesson: lessonId })).error).toBeNull()
    const theirs = await slideImageUrls(deps(other), other.id, lessonId)
    expect(theirs.success && Object.keys(theirs.data)).toEqual([id])
  })

  it('signs nothing for a member who may not read the lesson, or who is not active', async () => {
    const id = await file(author)
    const lessonId = await lessonWithImage(author, id)
    expect(await slideImageUrls(deps(other), other.id, lessonId)).toEqual({ success: false, error: 'not_found' })
    expect(await slideImageUrls(deps(suspended), suspended.id, lessonId)).toEqual({
      success: false,
      error: 'forbidden',
    })
    expect(await slideImageUrls(deps(author), author.id, crypto.randomUUID())).toEqual({
      success: false,
      error: 'not_found',
    })
  })

  it('signs nothing for a file that is not a verified slide image, whatever a slide names', async () => {
    const video = await newFile('video')
    const lessonId = await lessonWithImage(author, video)
    expect(await slideImageUrls(deps(author), author.id, lessonId)).toEqual({ success: true, data: {} })
  })

  it('stops serving the image after the link expires', async () => {
    const id = await file(author)
    const sign = async (seconds: number) => {
      const urls = await signReads(service, [{ id, purpose: 'slide_image' }], seconds)
      return urls.success ? urls.data.get(id)! : ''
    }
    const expired = await sign(1)
    await new Promise((resolve) => setTimeout(resolve, 2500))
    // The second link shows that the image is still there, so only the expiry can stop the first.
    expect((await fetch(await sign(60))).status).toBe(200)
    expect((await fetch(expired)).status).toBe(400)
  })
})
