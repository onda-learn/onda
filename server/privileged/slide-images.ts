import type { SupabaseClient } from '@supabase/supabase-js'
// Relative imports: the worker runs this file for the image tool of the author agent, without the `@/` alias.
import { generateImageBytes, isImageModelConfigured } from '../agents/gateway.ts'
import { ModelError } from '../agents/model-types.ts'
import { requireActiveMember } from '../auth/active-member.ts'
import { detectImageType, imageTypes, isStorableImage, MAX_IMAGE_BYTES } from '../lessons/image-bytes.ts'
import { isUsableSlideImage, slideImageIds, unusableImageIds, type ImageFileFact } from '../lessons/slide-image-refs.ts'
import { readObject, removeObject, signReads, signUpload, storeObject, type StoredFile } from './storage.ts'
import { systemClock, type Clock } from '../review/clock.ts'
import { dayBounds } from '../review/local-day.ts'
import { fail, ok, type Result } from '../result.ts'
import type { Database } from '../supabase/database.types.ts'
import { readByIds } from '../supabase/read-all.ts'

// Slide images (E11, ADR-0036). The member client proves who the caller is and what they may read; the service client
// writes `files` and signs storage. An uploaded image and a generated one are the same kind of row.
type Client = SupabaseClient<Database>
export type Deps = { member: Client; service: Client; clock?: Clock }

// One member, one day of the organization's time zone, uploads and generated images together (E11-REQ-64).
export const DAILY_IMAGE_LIMIT = 20
// A signed read URL lives this long: enough to read a lesson, too short to pass around.
export const READ_URL_SECONDS = 900
const MAX_PROMPT_CHARS = 1000

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`slide-images ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

const extension: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

// ponytail: count then insert, so parallel requests can pass the limit by their number; a counter row if that ever matters.
async function checkDailyLimit(deps: Deps, memberId: string): Promise<Result<null>> {
  const clock = deps.clock ?? systemClock()
  const day = dayBounds(clock.now(), clock.timeZone)
  const { count, error } = await deps.service
    .from('files')
    .select('id', { count: 'exact', head: true })
    .eq('purpose', 'slide_image')
    .eq('created_by', memberId)
    .gte('created_at', day.start.toISOString())
    .lt('created_at', day.end.toISOString())
  if (error) return failure('checkDailyLimit', error)
  return (count ?? 0) >= DAILY_IMAGE_LIMIT ? fail('daily_limit') : ok(null)
}

async function addFile(
  service: Client,
  memberId: string,
  row: { filename: string; mediaType: string; sizeBytes: number },
): Promise<Result<StoredFile>> {
  const { data, error } = await service
    .from('files')
    .insert({
      purpose: 'slide_image',
      filename: row.filename,
      media_type: row.mediaType,
      size_bytes: row.sizeBytes,
      created_by: memberId,
    })
    .select('id')
    .single()
  return error ? failure('addFile', error) : ok({ id: data.id, purpose: 'slide_image' })
}

const verify = (service: Client, file: StoredFile, bytes: Uint8Array, mediaType: string) =>
  service
    .from('files')
    .update({
      status: 'verified',
      verified_at: new Date().toISOString(),
      size_bytes: bytes.length,
      media_type: mediaType,
    })
    .eq('id', file.id)
    .eq('status', 'pending')

// A row that will never be verified. The row stays, as every deleted row does (ADR-0017).
const discard = async (service: Client, file: StoredFile) => {
  await removeObject(service, file)
  const { error } = await service.from('files').update({ is_deleted: true }).eq('id', file.id)
  if (error) console.error(`slide-images discard: ${error.code}: ${error.message}`)
}

export type UploadInput = { filename: string; mediaType: string; sizeBytes: number }
// `url` takes the file by PUT, as a form with the file as its one part; `token` and `path` serve a Supabase client's uploadToSignedUrl.
export type UploadTarget = { fileId: string; bucket: string; path: string; token: string; url: string }

// Step 1 of an upload: a pending row and a signed target for the browser. The declared type and size are a first
// refusal only; `confirmSlideImageUpload` checks the bytes.
export async function requestSlideImageUpload(
  deps: Deps,
  memberId: string,
  input: UploadInput,
): Promise<Result<UploadTarget>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const named = input.filename.trim()
  if (
    named.length < 1 ||
    named.length > 255 ||
    !(imageTypes as readonly string[]).includes(input.mediaType) ||
    !Number.isInteger(input.sizeBytes) ||
    input.sizeBytes < 1 ||
    input.sizeBytes > MAX_IMAGE_BYTES
  )
    return fail('invalid')
  const limit = await checkDailyLimit(deps, memberId)
  if (!limit.success) return limit
  const file = await addFile(deps.service, memberId, {
    filename: named,
    mediaType: input.mediaType,
    sizeBytes: input.sizeBytes,
  })
  if (!file.success) return file
  const target = await signUpload(deps.service, file.data)
  if (!target.success) {
    await discard(deps.service, file.data)
    return target
  }
  return ok({ fileId: file.data.id, ...target.data })
}

// Step 2: the server finds the object, reads its bytes, and verifies the row only when they are an image within the limit.
// A repeat on a verified file is the same answer. Only the member who asked for the upload confirms it.
export async function confirmSlideImageUpload(
  deps: Deps,
  memberId: string,
  fileId: string,
): Promise<Result<{ fileId: string }>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const { data: row, error } = await deps.service
    .from('files')
    .select('id, status')
    .eq('id', fileId)
    .eq('purpose', 'slide_image')
    .eq('created_by', memberId)
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) return failure('confirm row', error)
  if (!row) return fail('not_found')
  if (row.status === 'verified') return ok({ fileId })
  const file: StoredFile = { id: row.id, purpose: 'slide_image' }
  const object = await readObject(deps.service, file)
  if (!object.success) return object
  const type = detectImageType(object.data)
  if (!type || !isStorableImage(object.data)) {
    await discard(deps.service, file)
    return fail('invalid')
  }
  const { error: verifyError } = await verify(deps.service, file, object.data, type)
  return verifyError ? failure('confirm verify', verifyError) : ok({ fileId })
}

// What a tool passes to have the call recorded (ADR-0036 decision 7): the run stores it as a `model_call` step of class `image`.
// The step table keeps no prompt (agent-run-steps.md), so the prompt is not stored.
export type ImageCallRecord = { model: string; prompt: string; fileId: string; startedAt: Date; endedAt: Date }

// One image for one prompt, as a verified file of the member. It returns the file id, never a URL. The prompt holds
// only the author's own text (ADR-0036 decision 5): the caller builds it, this function adds nothing.
export async function generateSlideImage(
  deps: Deps,
  memberId: string,
  prompt: string,
  record?: (call: ImageCallRecord) => Promise<void>,
  signal?: AbortSignal,
): Promise<Result<{ fileId: string }>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const text = prompt.trim()
  if (text.length < 1 || text.length > MAX_PROMPT_CHARS) return fail('invalid')
  if (!isImageModelConfigured()) return fail('no_model')
  const limit = await checkDailyLimit(deps, memberId)
  if (!limit.success) return limit

  const startedAt = new Date()
  let made: Awaited<ReturnType<typeof generateImageBytes>>
  try {
    made = await generateImageBytes(text, { signal })
  } catch (error) {
    console.error(`slide-images generate: ${error instanceof ModelError ? error.code : 'error'}`)
    return fail(error instanceof ModelError && error.code === 'no_model' ? 'no_model' : 'unavailable')
  }
  const endedAt = new Date()
  const type = detectImageType(made.bytes)
  if (!type || !isStorableImage(made.bytes)) return fail('invalid')

  const file = await addFile(deps.service, memberId, {
    filename: `generated.${extension[type]}`,
    mediaType: type,
    sizeBytes: made.bytes.length,
  })
  if (!file.success) return file
  const stored = await storeObject(deps.service, file.data, made.bytes, type)
  if (!stored.success) {
    await discard(deps.service, file.data)
    return stored
  }
  const { error } = await verify(deps.service, file.data, made.bytes, type)
  if (error) return failure('generate verify', error)
  await record?.({ model: made.model, prompt: text, fileId: file.data.id, startedAt, endedAt })
  return ok({ fileId: file.data.id })
}

// The facts the image check needs, for the files that content names.
async function imageFacts(service: Client, ids: string[]): Promise<Result<ImageFileFact[]>> {
  if (ids.length === 0) return ok([])
  const { rows, error } = await readByIds(ids, (chunk, from, to) =>
    service.from('files').select('id, purpose, status, is_deleted').in('id', chunk).order('id').range(from, to),
  )
  return error ? failure('imageFacts', error) : ok(rows)
}

// E11-REQ-66: every file that Slides content names is a verified, kept `slide_image`. `invalid` when one is not.
export async function checkSlideImages(service: Client, content: unknown): Promise<Result<null>> {
  const ids = slideImageIds(content)
  const facts = await imageFacts(service, ids)
  if (!facts.success) return facts
  return unusableImageIds(content, facts.data).length === 0 ? ok(null) : fail('invalid')
}

// The same facts for the publication validator, which takes them as data. A lesson's images are all those of its Slides.
export async function lessonImageFacts(service: Client, contents: unknown[]): Promise<Result<ImageFileFact[]>> {
  return imageFacts(service, [...new Set(contents.flatMap(slideImageIds))])
}

// E11-REQ-60: signed URLs for the images of one lesson, by file id. The lesson's slides are read through the member
// client, so a member who may not read the lesson gets `not_found` and nothing is signed.
export async function slideImageUrls(
  deps: Deps,
  memberId: string,
  lessonId: string,
): Promise<Result<Record<string, string>>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const { data, error } = await deps.member
    .from('lesson_activities')
    .select('content')
    .eq('lesson_id', lessonId)
    .eq('kind', 'slides')
  if (error) return failure('slideImageUrls', error)
  if (data.length === 0) return fail('not_found')
  const ids = [...new Set(data.flatMap((a) => slideImageIds(a.content)))]
  if (ids.length === 0) return ok({})
  const facts = await imageFacts(deps.service, ids)
  if (!facts.success) return facts
  // A file that is not a verified slide image has no URL, whatever the content says.
  const usable = facts.data.filter(isUsableSlideImage)
  const urls = await signReads(
    deps.service,
    usable.map(({ id }) => ({ id, purpose: 'slide_image' as const })),
    READ_URL_SECONDS,
  )
  return urls.success ? ok(Object.fromEntries(urls.data)) : urls
}
