import type { SupabaseClient } from '@supabase/supabase-js'
// Relative imports: the seed script runs this file without the `@/` alias.
import { fail, ok, type Result } from '../result.ts'

// The only module that calls the Storage API (ADR-0015, ADR-0003). Every call takes a `files` row; the bucket and the
// object path derive from its purpose and id, so no column holds a path or a URL. The caller has already proved the right.
// Only the Storage part of a client: any typed or untyped service client fits.
type Client = Pick<SupabaseClient, 'storage'>
export type StoredFile = { id: string; purpose: 'video' | 'source_document' | 'slide_image' | 'course_cover' }

const buckets: Record<StoredFile['purpose'], string> = {
  video: 'lesson-videos',
  source_document: 'lesson-sources',
  slide_image: 'slide-images',
  course_cover: 'course-covers',
}
const placeOf = (file: StoredFile) => ({ bucket: buckets[file.purpose], path: file.id })

// A message from Storage can name a bucket or a path: it stays in the log, and the caller gets a code.
function failure(where: string, error: { message: string }): Result<never> {
  console.error(`storage ${where}: ${error.message}`)
  return fail('unavailable')
}

// A target for one upload by the browser. The token works once for this path and never replaces an object.
export async function signUpload(
  service: Client,
  file: StoredFile,
): Promise<Result<{ bucket: string; path: string; token: string; url: string }>> {
  const { bucket, path } = placeOf(file)
  const { data, error } = await service.storage.from(bucket).createSignedUploadUrl(path)
  return error ? failure('signUpload', error) : ok({ bucket, path, token: data.token, url: data.signedUrl })
}

const absent = (where: string, error: { message: string } | null) =>
  error && !/not found|not_found|404/i.test(error.message) ? failure(where, error) : fail('not_found')

// The object's bytes, or `not_found` while nothing was uploaded.
export async function readObject(service: Client, file: StoredFile): Promise<Result<Uint8Array>> {
  const { bucket, path } = placeOf(file)
  const { data, error } = await service.storage.from(bucket).download(path)
  if (error || !data) return absent('readObject', error)
  return ok(new Uint8Array(await data.arrayBuffer()))
}

// The size that Storage holds, or `not_found` until the whole object has arrived.
export async function storedSize(service: Client, file: StoredFile): Promise<Result<number>> {
  const { bucket, path } = placeOf(file)
  const { data, error } = await service.storage.from(bucket).info(path)
  return error || data.size === undefined ? absent('storedSize', error) : ok(data.size)
}

// The first `length` bytes, for an object too large to hold in memory. A server may ignore the range and send
// everything, so the reader stops at `length` and cancels the rest.
export async function readStart(service: Client, file: StoredFile, length: number): Promise<Result<Uint8Array>> {
  const signed = await signReads(service, [file], 60)
  if (!signed.success) return signed
  const url = signed.data.get(file.id)
  if (!url) return fail('not_found')
  // The signal also keeps Next.js from copying the body, which it would then read to the end.
  const stop = new AbortController()
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    const response = await fetch(url, { headers: { Range: `bytes=0-${length - 1}` }, signal: stop.signal })
    reader = response.body?.getReader()
    if (!response.ok || !reader) return failure('readStart', { message: `status ${response.status}` })
    const start = new Uint8Array(length)
    let held = 0
    while (held < length) {
      const { done, value } = await reader.read()
      if (done) break
      start.set(value.subarray(0, length - held), held)
      held += Math.min(value.length, length - held)
    }
    return ok(start.subarray(0, held))
  } catch (error) {
    return failure('readStart', { message: error instanceof Error ? error.name : 'error' })
  } finally {
    // Not awaited: a cancel can wait for another reader of the same body.
    reader?.cancel().catch(() => {})
    stop.abort()
  }
}

// Bytes the server already holds. It refuses to replace an object unless the caller says so.
export async function storeObject(
  service: Client,
  file: StoredFile,
  bytes: Uint8Array,
  mediaType: string,
  opts: { replace?: boolean } = {},
): Promise<Result<null>> {
  const { bucket, path } = placeOf(file)
  const { error } = await service.storage
    .from(bucket)
    .upload(path, bytes, { contentType: mediaType, upsert: opts.replace === true })
  return error ? failure('storeObject', error) : ok(null)
}

export async function removeObject(service: Client, file: StoredFile): Promise<Result<null>> {
  const { bucket, path } = placeOf(file)
  const { error } = await service.storage.from(bucket).remove([path])
  return error ? failure('removeObject', error) : ok(null)
}

// Short-lived read URLs for files of one purpose, by file id. A file without an object is left out.
export async function signReads(
  service: Client,
  files: StoredFile[],
  seconds: number,
): Promise<Result<Map<string, string>>> {
  const urls = new Map<string, string>()
  for (const [bucket, group] of Object.entries(Object.groupBy(files, (f) => placeOf(f).bucket))) {
    // Storage takes at most 1,000 paths in one request.
    for (let from = 0; from < group!.length; from += 500) {
      const { data, error } = await service.storage.from(bucket).createSignedUrls(
        group!.slice(from, from + 500).map((f) => f.id),
        seconds,
      )
      if (error) return failure('signReads', error)
      for (const item of data) if (item.signedUrl && item.path) urls.set(item.path, item.signedUrl)
    }
  }
  return ok(urls)
}
