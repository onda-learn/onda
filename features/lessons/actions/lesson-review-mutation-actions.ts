'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import { approveLesson, declineLesson, removeLessonAsAdmin } from '@/features/lessons/services/lesson-review'
import { fail, type Result } from '@/server/result'

const id = z.uuid()
const note = z.string().max(500)

// The admin right is checked in the database on every call, never taken from the session.
export async function approveLessonAction(lessonId: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return approveLesson(session.data.client, session.data.memberId, parsed.data)
}

export async function declineLessonAction(lessonId: string, text: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  const parsedNote = note.safeParse(text)
  if (!parsed.success || !parsedNote.success) return fail('invalid')
  return declineLesson(session.data.client, session.data.memberId, parsed.data, parsedNote.data)
}

export async function removeLessonAsAdminAction(lessonId: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return removeLessonAsAdmin(session.data.client, session.data.memberId, parsed.data)
}
