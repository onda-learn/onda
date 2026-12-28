'use server'

import { z } from 'zod'
import { requireSession } from '@/features/access/services/current-member'
import {
  copyLesson,
  removeSharedLesson,
  shareLesson,
  startLessonUpdate,
  type ShareOutcome,
} from '@/features/lessons/services/lesson-sharing'
import { imageFactsOfContents } from '@/server/privileged/slide-images-server'
import { fail, type Result } from '@/server/result'

const id = z.uuid()

// The member is the session's: a caller names a lesson and nothing else, and the database checks it is theirs.
export async function shareLessonAction(lessonId: string): Promise<Result<ShareOutcome>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return shareLesson(session.data.client, session.data.memberId, parsed.data, imageFactsOfContents)
}

export async function copyLessonAction(lessonId: string): Promise<Result<{ id: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return copyLesson(session.data.client, session.data.memberId, parsed.data)
}

export async function startLessonUpdateAction(lessonId: string): Promise<Result<{ id: string }>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return startLessonUpdate(session.data.client, session.data.memberId, parsed.data)
}

export async function removeSharedLessonAction(lessonId: string): Promise<Result<null>> {
  const session = await requireSession()
  if (!session.success) return session
  const parsed = id.safeParse(lessonId)
  if (!parsed.success) return fail('invalid')
  return removeSharedLesson(session.data.client, session.data.memberId, parsed.data)
}
