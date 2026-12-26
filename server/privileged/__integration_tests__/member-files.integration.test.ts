import { describe, expect, it, vi, beforeAll } from 'vitest'
import { POST as verifyRoute } from '@/app/api/v1/files/[id]/verify/route'
import { POST as requestRoute } from '@/app/api/v1/files/route'
import { MAX_IMAGE_BYTES } from '@/server/lessons/image-bytes'
import { ownFiles } from '@/server/privileged/member-files-server'
import { DAILY_IMAGE_LIMIT } from '@/server/privileged/slide-images'
import { readObject } from '@/server/privileged/storage'
import { newCaller, service, type Caller } from '@/tests/support/onda-db'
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
  return (bytes: Buffer) =>
    fetch(location, {
      method: 'PATCH',
      headers: { ...headers, 'upload-offset': '0', 'content-type': 'application/offset+octet-stream' },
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
    ['purpose', { purpose: 'video' }],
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
