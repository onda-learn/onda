'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { readDocumentFile, saveReferences } from '@/features/lessons/services/lesson-references'
import { ownFiles } from '@/server/privileged/member-files-server'
import { imageFactsOfContents } from '@/server/privileged/slide-images-server'
import { fail, type Result } from '@/server/result'

export async function saveReferencesAction(lessonId: string, version: number, references: unknown) {
  const session = await requireSession()
  if (!session.success) return session
  const id = z.uuid().safeParse(lessonId)
  if (!id.success) return fail('invalid')
  return saveReferences(session.data.client, session.data.memberId, id.data, version, references, {
    imageFacts: imageFactsOfContents,
    ownFiles,
  })
}

// A form, because a file travels to a Server Action only in one.
export async function readDocumentAction(form: FormData): Promise<Result<{ text: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  const file = form.get('file')
  if (!(file instanceof File)) return fail('invalid')
  return readDocumentFile(session.data.client, session.data.memberId, file)
}
