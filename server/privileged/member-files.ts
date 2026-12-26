import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { requireActiveMember } from '../auth/active-member.ts'
import { detectImageType, imageTypes, isStorableImage, MAX_IMAGE_BYTES } from '../lessons/image-bytes.ts'
import { fail, ok, type Result } from '../result.ts'
import type { Database } from '../supabase/database.types.ts'
import { requestSlideImageUpload, type Deps } from './slide-images.ts'
import { readObject, removeObject, type StoredFile } from './storage.ts'

// The files that a member's own tool sends. The tool is never trusted: a file is usable only after the server has read it.
type Client = SupabaseClient<Database>

// What each purpose accepts. `request` applies the purpose's daily limit, makes the row and signs the object.
const rules = {
  slide_image: {
    types: imageTypes as readonly string[],
    maxBytes: MAX_IMAGE_BYTES,
    typeOf: (bytes: Uint8Array): string | null => (isStorableImage(bytes) ? detectImageType(bytes) : null),
    request: requestSlideImageUpload,
  },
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
  const { fileId, bucket, path, token, url } = target.data
  return ok({
    id: fileId,
    upload: {
      // Cut from the address that Storage signed, so an installation behind a path prefix keeps it.
      url: url.replace(/\/object\/upload\/sign\/.*$/, '/upload/resumable/sign'),
      headers: { 'x-signature': token },
      metadata: { bucketName: bucket, objectName: path, contentType: input.mediaType },
      chunkBytes: CHUNK_BYTES,
    },
  })
}

// A repeat on a verified file is the same answer. A file that fails is removed, and its row can never be verified.
export async function verifyUpload(deps: Deps, memberId: string, fileId: string): Promise<Result<{ id: string }>> {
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
  if (row.status === 'verified') return ok({ id: fileId })

  const file: StoredFile = { id: fileId, purpose: row.purpose as UploadPurpose }
  // ponytail: reads the whole object, which an image allows. A large purpose needs the stored size and a range read.
  const object = await readObject(deps.service, file)
  if (!object.success) return object
  const type = rules[row.purpose as UploadPurpose].typeOf(object.data)
  const reason =
    object.data.length !== row.size_bytes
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
  const { data, error } = await service
    .from('files')
    .select('id')
    .in('id', wanted)
    .eq('purpose', purpose)
    .eq('created_by', memberId)
    .eq('status', 'verified')
    .eq('is_deleted', false)
  return error ? failure('ownFiles', error) : ok(data.map((file) => file.id))
}
