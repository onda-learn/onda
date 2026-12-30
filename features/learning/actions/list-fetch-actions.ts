'use server'

import { requireSession } from '@/features/access/services/current-member'
import {
  listCoursesPage,
  listLessonsPage,
  type CourseCursor,
  type LessonCursor,
} from '@/features/learning/services/list-pages'
import type { PageRequest } from '@/features/shared/paged'

export async function loadLessonsAction(request: PageRequest<LessonCursor>) {
  const session = await requireSession()
  if (!session.success) return session
  return listLessonsPage(session.data.client, session.data.memberId, request)
}

export async function loadCoursesAction(request: PageRequest<CourseCursor>) {
  const session = await requireSession()
  if (!session.success) return session
  return listCoursesPage(session.data.client, session.data.memberId, request)
}
