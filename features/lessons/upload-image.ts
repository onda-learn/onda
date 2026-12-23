import type { UploadInput, UploadTarget } from '@/server/privileged/slide-images'
import { fail, type Result } from '@/server/result'

// E11-REQ-61: the browser's three steps. The server signs a target and checks the bytes; the file goes straight to storage.
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export type UploadActions = {
  request: (input: UploadInput) => Promise<Result<UploadTarget>>
  confirm: (fileId: string) => Promise<Result<{ fileId: string }>>
}

// The signed target takes one PUT: a form with the file as its one part.
export async function uploadImage(
  actions: UploadActions,
  file: File,
  publishableKey: string,
): Promise<Result<{ fileId: string }>> {
  const asked = await actions.request({ filename: file.name, mediaType: file.type, sizeBytes: file.size })
  if (!asked.success) return asked
  const body = new FormData()
  body.append('cacheControl', '3600')
  body.append('', file)
  const put = await fetch(asked.data.url, { method: 'PUT', body, headers: { apikey: publishableKey } })
  return put.ok ? actions.confirm(asked.data.fileId) : fail('unavailable')
}
