import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { requireActiveMember } from '../auth/active-member.ts'
import { detectImageType, imageTypes, isStorableImage, MAX_IMAGE_BYTES } from '../lessons/image-bytes.ts'
import { isMp4, MP4_HEAD_BYTES } from '../lessons/video-bytes.ts'
import { fail, ok, type Result } from '../result.ts'
import { systemClock } from '../review/clock.ts'
import { dayBounds } from '../review/local-day.ts'
import type { Database } from '../supabase/database.types.ts'
import { readByIds } from '../supabase/read-all.ts'
import { requestSlideImageUpload, type Deps, type UploadInput, type UploadTarget } from './slide-images.ts'
import { readObject, readStart, removeObject, signUpload, storedSize, type StoredFile } from './storage.ts'

// The files that a member's own tool sends. The tool is never trusted: a file is usable only after the server has read it.
type Client = SupabaseClient<Database>

export const MAX_VIDEO_BYTES = 500 * 1024 * 1024
export const DAILY_VIDEO_LIMIT = 20
export const DAILY_COVER_LIMIT = 20

// An image is small enough to read whole. A video never is: only its stored size and first bytes are read.
type Stored = { size: number; bytes: Uint8Array }
async function readImage(service: Client, file: StoredFile): Promise<Result<Stored>> {
  const object = await readObject(service, file)
  return object.success ? ok({ size: object.data.length, bytes: object.data }) : object
}
async function readVideo(service: Client, file: StoredFile): Promise<Result<Stored>> {
  const size = await storedSize(service, file)
  if (!size.success) return size
  const start = await readStart(service, file, MP4_HEAD_BYTES)
  return start.success ? ok({ size: size.data, bytes: start.data }) : start
}

// One member, one day of the organization's time zone.
// ponytail: count then insert, so parallel requests can pass the limit by their number; a counter row if that ever matters.
const countedUpload =
  (purpose: 'video' | 'course_cover', dailyLimit: number) =>
  async (deps: Deps, memberId: string, input: UploadInput): Promise<Result<UploadTarget>> => {
    const active = await requireActiveMember(deps.member, memberId)
    if (!active.success) return active
    const clock = deps.clock ?? systemClock()
    const day = dayBounds(clock.now(), clock.timeZone)
    const { count, error } = await deps.service
      .from('files')
      .select('id', { count: 'exact', head: true })
      .eq('purpose', purpose)
      .eq('created_by', memberId)
      .gte('created_at', day.start.toISOString())
      .lt('created_at', day.end.toISOString())
    if (error) return failure('daily limit', error)
    if ((count ?? 0) >= dailyLimit) return fail('daily_limit')
    const { data, error: addError } = await deps.service
      .from('files')
      .insert({
        purpose,
        filename: input.filename,
        media_type: input.mediaType,
        size_bytes: input.sizeBytes,
        created_by: memberId,
      })
      .select('id')
      .single()
    if (addError) return failure('add', addError)
    const target = await signUpload(deps.service, { id: data.id, purpose })
    if (target.success) return ok({ fileId: data.id, ...target.data })
    const { error: discardError } = await deps.service.from('files').update({ is_deleted: true }).eq('id', data.id)
    if (discardError) return failure('discard', discardError)
    return target
  }

const picture = {
  types: imageTypes as readonly string[],
  maxBytes: MAX_IMAGE_BYTES,
  typeOf: (bytes: Uint8Array): string | null => (isStorableImage(bytes) ? detectImageType(bytes) : null),
  read: readImage,
}
// What each purpose accepts. `request` applies the purpose's daily limit, makes the row and signs the object.
const rules = {
  slide_image: {
    ...picture,
    request: requestSlideImageUpload,
  },
  video: {
    types: ['video/mp4'] as readonly string[],
    maxBytes: MAX_VIDEO_BYTES,
    typeOf: (start: Uint8Array): string | null => (isMp4(start) ? 'video/mp4' : null),
    read: readVideo,
    request: countedUpload('video', DAILY_VIDEO_LIMIT),
  },
  course_cover: { ...picture, request: countedUpload('course_cover', DAILY_COVER_LIMIT) },
}
export type UploadPurpose = keyof typeof rules
export const uploadPurposes = Object.keys(rules) as [UploadPurpose, ...UploadPurpose[]]

export type FileInput = { purpose: UploadPurpose; filename: string; mediaType: string; sizeBytes: number }
export type FileUpload = {
  url: string
  headers: Record<string, string>
  metadata: Record<string, string>
  chunkBytes: number
}

// The resumable protocol of Storage takes chunks of this size only.
const CHUNK_BYTES = 6 * 1024 * 1024

const refuse = (field: string, message: string) => fail('invalid', [{ field, message }])
const isId = (id: string) => z.guid().safeParse(id).success

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`member-files ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

export async function requestUpload(
  deps: Deps,
  memberId: string,
  input: FileInput,
): Promise<Result<{ id: string; upload: FileUpload }>> {
  const rule = rules[input.purpose]
  if (!rule.types.includes(input.mediaType)) return refuse('mediaType', `Use one of ${rule.types.join(', ')}`)
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > rule.maxBytes)
    return refuse('sizeBytes', `The file must have 1 to ${rule.maxBytes} bytes`)
  const target = await rule.request(deps, memberId, input)
  if (!target.success) return target
  return ok({ id: target.data.fileId, upload: uploadOf(target.data, input.mediaType) })
}

function uploadOf({ bucket, path, token, url }: Omit<UploadTarget, 'fileId'>, mediaType: string): FileUpload {
  return {
    // Cut from the address that Storage signed, so an installation behind a path prefix keeps it.
    url: url.replace(/\/object\/upload\/sign\/.*$/, '/upload/resumable/sign'),
    headers: { 'x-signature': token },
    metadata: { bucketName: bucket, objectName: path, contentType: mediaType },
    chunkBytes: CHUNK_BYTES,
  }
}

// The member's own file that is still usable, or `not_found`: any other id tells nothing about itself.
async function ownRow(deps: Deps, memberId: string, fileId: string) {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  if (!isId(fileId)) return fail('not_found')
  const { data: row, error } = await deps.service
    .from('files')
    .select('purpose, status, media_type, size_bytes')
    .eq('id', fileId)
    .eq('created_by', memberId)
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) return failure('row', error)
  if (!row || !(row.purpose in rules)) return fail('not_found')
  return ok({ ...row, purpose: row.purpose as UploadPurpose })
}

// A new signature for an upload that outlived its link. The upload itself, and what it holds, stays.
export async function requestLink(
  deps: Deps,
  memberId: string,
  fileId: string,
): Promise<Result<{ id: string; upload: FileUpload }>> {
  const row = await ownRow(deps, memberId, fileId)
  if (!row.success) return row
  const arrived = fail('conflict', [{ field: 'id', message: 'The whole file has arrived. Verify it.' }])
  if (row.data.status !== 'pending') return arrived
  const file: StoredFile = { id: fileId, purpose: row.data.purpose }
  // Storage signs no upload over an object, so a file that has arrived needs its check instead.
  const size = await storedSize(deps.service, file)
  if (size.success) return arrived
  if (size.error !== 'not_found') return size
  const target = await signUpload(deps.service, file)
  return target.success ? ok({ id: fileId, upload: uploadOf(target.data, row.data.media_type) }) : target
}

// A repeat on a verified file is the same answer. A file that fails is removed, and its row can never be verified.
export async function verifyUpload(deps: Deps, memberId: string, fileId: string): Promise<Result<{ id: string }>> {
  const found = await ownRow(deps, memberId, fileId)
  if (!found.success) return found
  const row = found.data
  if (row.status === 'verified') return ok({ id: fileId })

  const file: StoredFile = { id: fileId, purpose: row.purpose }
  const rule = rules[row.purpose]
  const object = await rule.read(deps.service, file)
  if (!object.success) return object
  const type = rule.typeOf(object.data.bytes)
  const reason =
    object.data.size !== row.size_bytes
      ? 'The stored size differs from the declared size'
      : type !== row.media_type
        ? 'The content is not of the declared type'
        : null
  if (reason) {
    await removeObject(deps.service, file)
    const { error: discardError } = await deps.service.from('files').update({ is_deleted: true }).eq('id', fileId)
    if (discardError) return failure('discard', discardError)
    return refuse('file', reason)
  }
  const { error: verifyError } = await deps.service
    .from('files')
    .update({ status: 'verified', verified_at: new Date().toISOString() })
    .eq('id', fileId)
    .eq('status', 'pending')
  return verifyError ? failure('verify', verifyError) : ok({ id: fileId })
}

// The ids that the member may put in their own content. Any other id is left out, so it tells nothing about itself.
export async function ownFiles(
  service: Client,
  memberId: string,
  purpose: UploadPurpose,
  ids: string[],
): Promise<Result<string[]>> {
  const wanted = ids.filter(isId)
  if (wanted.length === 0) return ok([])
  const { rows, error } = await readByIds(wanted, (chunk, from, to) =>
    service
      .from('files')
      .select('id')
      .in('id', chunk)
      .eq('purpose', purpose)
      .eq('created_by', memberId)
      .eq('status', 'verified')
      .eq('is_deleted', false)
      .order('id')
      .range(from, to),
  )
  return error ? failure('ownFiles', error) : ok(rows.map((file) => file.id))
}
