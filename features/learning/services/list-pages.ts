import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { ExploreCourse } from '@/features/learning/components/explore-view'
import type { SearchLesson } from '@/features/learning/components/lesson-search-list'
import { isLessonDone } from '@/features/learning/services/build-course-map'
import { withCovers } from '@/features/learning/services/explore-reads'
import { toTheme } from '@/features/learning/theme'
import { MAX_RETURN, MAX_SEARCH, type Paged, type PageRequest } from '@/features/shared/paged'
import { requireActiveMember } from '@/server/auth/active-member'
import { fail, ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

// The Lessons tab and Explore, a page at a time. Postgres orders and searches; RLS decides what each page holds.
type Client = SupabaseClient<Database>

const LESSON_PAGE = 30
const COURSE_PAGE = 24

export type LessonCursor = { title: string; id: string }
export type CourseCursor = { group: number; order: number; title: string; id: string }

const request = z.object({
  search: z.string().max(MAX_SEARCH),
  limit: z.number().int().min(1).max(MAX_RETURN).optional(),
})
const lessonRequest = request.extend({ after: z.object({ title: z.string(), id: z.uuid() }).nullable() })
const courseRequest = request.extend({
  after: z
    .object({ group: z.number().int().min(0).max(3), order: z.number(), title: z.string(), id: z.uuid() })
    .nullable(),
})
const heldBy = z.array(z.object({ id: z.string(), title: z.string() }))

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`list-pages ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

// A read of one row past the page tells whether another page follows.
function cut<R>(rows: R[], size: number) {
  const items = rows.slice(0, size)
  return { items, last: rows.length > size ? items[items.length - 1]! : null }
}

export async function listLessonsPage(
  client: Client,
  memberId: string,
  input: PageRequest<LessonCursor>,
): Promise<Result<Paged<SearchLesson, LessonCursor>>> {
  const parsed = lessonRequest.safeParse(input)
  if (!parsed.success) return fail('invalid')
  const { search, after, limit = LESSON_PAGE } = parsed.data
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { data, error } = await client.rpc('lessons_page', {
    p_search: search,
    p_after_title: after?.title,
    p_after_id: after?.id,
    p_limit: limit + 1,
  })
  if (error) return failure('lessons', error)
  const { items, last } = cut(data, limit)
  return ok({
    items: items.map((l) => ({
      id: l.id,
      title: l.title,
      activityCount: l.activity_count,
      completed: l.completed_count,
      href: `/lessons/${l.id}`,
      done: isLessonDone(l.activity_count, l.completed_count),
      courses: heldBy.parse(l.courses).map((c) => ({ ...c, href: `/courses/${c.id}` })),
    })),
    next: last && { title: last.title, id: last.id },
  })
}

export async function listCoursesPage(
  client: Client,
  memberId: string,
  input: PageRequest<CourseCursor>,
): Promise<Result<Paged<ExploreCourse, CourseCursor>>> {
  const parsed = courseRequest.safeParse(input)
  if (!parsed.success) return fail('invalid')
  const { search, after, limit = COURSE_PAGE } = parsed.data
  const active = await requireActiveMember(client, memberId)
  if (!active.success) return active
  const { data, error } = await client.rpc('courses_page', {
    p_search: search,
    p_after_group: after?.group,
    p_after_order: after?.order,
    p_after_title: after?.title,
    p_after_id: after?.id,
    p_limit: limit + 1,
  })
  if (error) return failure('courses', error)
  const { items, last } = cut(data, limit)
  const cards = items.map((c) => ({
    id: c.id,
    title: c.title,
    theme: toTheme(c.theme),
    started: c.started,
    done: c.done_count,
    total: c.stop_count,
    href: `/courses/${c.id}`,
  }))
  return ok({
    items: await withCovers(client, memberId, cards),
    next: last && { group: last.position_group, order: last.published_order, title: last.title, id: last.id },
  })
}
