'use server'

import { getLocale } from 'next-intl/server'
import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { createDraft, deleteDraft } from '@/features/lessons/services/member-lessons'
import { saveMemberDraft } from '@/features/lessons/services/save-draft-web'
import type { DraftParts, SaveResult } from '@/server/lessons/save-draft'
import type { UploadInput, UploadTarget } from '@/server/privileged/slide-images'
import { checkImagesOfContent, confirmImageUpload, requestImageUpload } from '@/server/privileged/slide-images-server'
import { fail, type Result } from '@/server/result'

// The author is the session's member: the database sets it, and the client names none.
export async function createDraftAction(): Promise<Result<{ id: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  return createDraft(session.data.client, session.data.memberId, await getLocale())
}

export async function deleteDraftAction(lessonId: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z.uuid().safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return deleteDraft(session.data.client, session.data.memberId, parsed.data)
}

// The parts are checked in full by the save module; here only their outline, so a malformed call never reaches it.
const partsSchema = z.strictObject({
  basics: z.record(z.string(), z.string()).optional(),
  slides: z.array(z.record(z.string(), z.unknown())).optional(),
  questions: z.array(z.record(z.string(), z.unknown())).optional(),
  labels: z.record(z.string(), z.unknown()).optional(),
})

// E11-REQ-32: the author saves what they changed, with the version the form read.
export async function saveDraftAction(
  lessonId: string,
  version: number,
  parts: DraftParts,
): Promise<SaveResult | Extract<Result<never>, { success: false }>> {
  const session = await requireSession()
  if (!session.success) return session
  const input = z
    .object({ lessonId: z.uuid(), version: z.number().int().min(1), parts: partsSchema })
    .safeParse({ lessonId, version, parts })
  if (!input.success) return fail('invalid')
  return saveMemberDraft(
    session.data.client,
    input.data.lessonId,
    input.data.version,
    input.data.parts as DraftParts,
    checkImagesOfContent,
  )
}

// E11-REQ-61: step 1 of an image upload, for the author's slide. The server signs a target and checks the declared type and size.
export async function requestImageUploadAction(input: UploadInput): Promise<Result<UploadTarget>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z
    .strictObject({ filename: z.string().min(1).max(255), mediaType: z.string().max(100), sizeBytes: z.number().int() })
    .safeParse(input)
  if (!parsed.success) return fail('invalid')
  return requestImageUpload(session.data.client, session.data.memberId, parsed.data)
}

// Step 2: the server reads the stored bytes and verifies the file only when they are an image.
export async function confirmImageUploadAction(fileId: string): Promise<Result<{ fileId: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = z.uuid().safeParse(fileId)
  if (!parsed.success) return fail('invalid')
  return confirmImageUpload(session.data.client, session.data.memberId, parsed.data)
}
