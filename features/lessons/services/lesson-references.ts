import type { SupabaseClient } from '@supabase/supabase-js'
import { saveLesson, type ImageFacts, type OwnFiles } from '@/features/lessons/services/lesson-document'
import { requireActiveMember } from '@/server/auth/active-member'
import { documentText, MAX_DOCUMENT_BYTES } from '@/server/lessons/document-text'
import { saveLessonSchema } from '@/server/lessons/lesson-document'
import { fail, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The draft screen's references go through the whole-document save, with nothing but the list, so nothing else changes.
export async function saveReferences(
  client: Client,
  memberId: string,
  lessonId: string,
  version: number,
  references: unknown,
  reads: { imageFacts: ImageFacts; ownFiles: OwnFiles },
) {
  const body = saveLessonSchema.safeParse({ version, references })
  if (!body.success) return fail('invalid')
  return saveLesson(client, memberId, lessonId, body.data, reads)
}

// The text of an author's file, for them to check before they save it. Nothing is stored.
export async function readDocumentFile(
  client: Client,
  memberId: string,
  file: File,
): Promise<Result<{ text: string }>> {
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  // Before the bytes are read into memory.
  if (file.size > MAX_DOCUMENT_BYTES) return fail('file_too_large')
  return documentText(new Uint8Array(await file.arrayBuffer()), file.name)
}
