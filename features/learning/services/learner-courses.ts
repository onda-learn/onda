import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course, LessonListItem } from '@/features/learning/components/lesson-list'
import { countCompleted } from '@/features/learning/services/build-course-map'
import { buildLessonList } from '@/features/learning/services/build-lesson-list'
import { chooseFirstOpen, chooseFromLast, type NextLesson } from '@/features/learning/services/choose-keep-learning'
import { fail, ok, type Result } from '@/server/result'
import { readAll, readByIds } from '@/server/supabase/read-all'
import type { Database } from '@/server/supabase/database.types'

// What one learner needs of the courses and lessons, never the whole installation. RLS decides what each read returns.
type Client = SupabaseClient<Database>
export type LearnerList = { courses: Course[]; otherLessons: LessonListItem[] }
// `completed` counts the required live steps done per lesson. A lesson with only optional ones done holds 0: it is started. `learned` holds the newest progress time per lesson.
export type Progress = { completed: Record<string, number>; learned: Map<string, string> }

function failure(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`learner-courses ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

export async function readProgress(client: Client, memberId: string): Promise<Result<Progress>> {
  const read = await readAll((from, to) =>
    client
      .from('activity_progress')
      .select('lesson_id, activity_id, created_at, lesson_activities(is_optional)')
      .eq('member_id', memberId)
      .order('created_at')
      .order('id')
      .range(from, to),
  )
  if (read.error) return failure('progress', read.error)
  // Progress keeps the rows of retired steps. RLS hides those steps, so their rows leave the count.
  const live = read.rows.filter((r) => r.lesson_activities)
  return ok({
    completed: {
      ...Object.fromEntries(live.map((r) => [r.lesson_id, 0])),
      ...countCompleted(live.filter((r) => !r.lesson_activities!.is_optional)),
    },
    // The rows come oldest first, so the newest time of a lesson stays.
    learned: new Map(read.rows.map((r) => [r.lesson_id, r.created_at])),
  })
}

// The text keeps the microseconds that a Date drops.
const byTime = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

// The course a lesson page leads back to: the first published course that holds the lesson, as on the summary.
// Null for a lesson in no course the member reads, and for a failed read: the page then leads to all lessons.
export async function courseOfLesson(client: Client, lessonId: string): Promise<string | null> {
  const holders = await readAll((from, to) =>
    client.from('lecture_lessons').select('course_id').eq('lesson_id', lessonId).order('id').range(from, to),
  )
  if (holders.error) {
    failure('lesson course', holders.error)
    return null
  }
  if (holders.rows.length === 0) return null
  const first = await client
    .from('courses')
    .select('id')
    .in(
      'id',
      holders.rows.map((h) => h.course_id),
    )
    .eq('status', 'published')
    .order('published_at')
    .order('title')
    .order('id')
    .limit(1)
    .maybeSingle()
  if (first.error) failure('lesson course', first.error)
  return first.data?.id ?? null
}

// The given published courses and those that hold the given lessons, the first published first, each with its lessons.
// `otherLessons` holds the given lessons that none of these courses places.
export async function readCourses(
  client: Client,
  { courseIds = [], lessonIds = [] }: { courseIds?: string[]; lessonIds?: string[] },
  completed: Record<string, number>,
): Promise<Result<LearnerList>> {
  const holders = await readByIds([...new Set(lessonIds)], (ids, from, to) =>
    client.from('lecture_lessons').select('course_id').in('lesson_id', ids).order('id').range(from, to),
  )
  if (holders.error) return failure('holders', holders.error)
  const ids = [...new Set([...courseIds, ...holders.rows.map((h) => h.course_id)])]
  const [courses, lectures, placements] = await Promise.all([
    readByIds(ids, (chunk, from, to) =>
      client
        .from('courses')
        .select('id, title, theme, is_featured, published_at, has_final_quiz')
        .in('id', chunk)
        .eq('status', 'published')
        .order('id')
        .range(from, to),
    ),
    readByIds(ids, (chunk, from, to) =>
      client
        .from('lectures')
        .select('id, course_id, title, position')
        .in('course_id', chunk)
        .order('id')
        .range(from, to),
    ),
    readByIds(ids, (chunk, from, to) =>
      client
        .from('lecture_lessons')
        .select('lecture_id, lesson_id, position')
        .in('course_id', chunk)
        .order('id')
        .range(from, to),
    ),
  ])
  if (courses.error) return failure('courses', courses.error)
  if (lectures.error) return failure('lectures', lectures.error)
  if (placements.error) return failure('placements', placements.error)
  const lessons = await readByIds(
    [...new Set([...lessonIds, ...placements.rows.map((p) => p.lesson_id)])],
    (chunk, from, to) =>
      client
        .from('lessons')
        .select('id, title, status, lesson_activities(count)')
        .in('id', chunk)
        .eq('status', 'published')
        .eq('lesson_activities.is_optional', false)
        .order('id')
        .range(from, to),
  )
  if (lessons.error) return failure('lessons', lessons.error)
  return ok(
    buildLessonList({
      courses: courses.rows.sort(
        (a, b) =>
          byTime(a.published_at!, b.published_at!) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
      ),
      lectures: lectures.rows,
      placements: placements.rows,
      lessons: lessons.rows.map((l) => ({ id: l.id, title: l.title ?? '', status: l.status })),
      activityCounts: Object.fromEntries(lessons.rows.map((l) => [l.id, l.lesson_activities[0]?.count ?? 0])),
      completedCounts: completed,
    }),
  )
}

// The first page of `firstOpen`. Each miss doubles the page, up to what one request returns, so a learner who has finished
// nearly everything makes few requests.
const COURSES = 20
const LESSONS = 100
const grow = (size: number) => Math.min(size * 2, 1000)

// The first unfinished published lesson: courses first, in their order, then the rest by title. It reads until it finds one,
// so a learner with much left reads one short page. `hasLessons` is false when nothing is published for them.
async function firstOpen(client: Client, completed: Record<string, number>): Promise<Result<NextLesson>> {
  for (let from = 0, size = COURSES; ; from += size, size = grow(size)) {
    const page = await client
      .from('courses')
      .select('id')
      .eq('status', 'published')
      .order('published_at')
      .order('title')
      .order('id')
      .range(from, from + size - 1)
    if (page.error) return failure('course order', page.error)
    const list = await readCourses(client, { courseIds: page.data.map((c) => c.id) }, completed)
    if (!list.success) return list
    const target = chooseFirstOpen(list.data)
    if (target) return ok({ target, hasLessons: true })
    if (page.data.length < size) break
  }
  // Every lesson in a course is finished, so an unfinished one stands in none.
  for (let from = 0, size = LESSONS; ; from += size, size = grow(size)) {
    const page = await client
      .from('lessons')
      .select('id, title, status, lesson_activities(count)')
      .eq('status', 'published')
      .eq('lesson_activities.is_optional', false)
      .order('title')
      .order('id')
      .range(from, from + size - 1)
    if (page.error) return failure('lesson order', page.error)
    const { otherLessons } = buildLessonList({
      courses: [],
      lectures: [],
      placements: [],
      lessons: page.data.map((l) => ({ id: l.id, title: l.title ?? '', status: l.status })),
      activityCounts: Object.fromEntries(page.data.map((l) => [l.id, l.lesson_activities[0]?.count ?? 0])),
      completedCounts: completed,
    })
    const target = chooseFirstOpen({ courses: [], otherLessons })
    if (target || page.data.length < size) return ok({ target, hasLessons: from > 0 || page.data.length > 0 })
  }
}

// The next lesson by the rules of the home page. `list` must hold every course of the lesson last worked on.
export async function nextLesson(
  client: Client,
  list: LearnerList,
  lastLessonId: string | null,
  completed: Record<string, number>,
): Promise<Result<NextLesson>> {
  const target = chooseFromLast(list, lastLessonId)
  return target ? ok({ target, hasLessons: true }) : firstOpen(client, completed)
}

// What the summary of a finished lesson needs: the courses that hold it, and the lesson that comes next.
export async function lessonContext(
  client: Client,
  memberId: string,
  lessonId: string,
): Promise<Result<NextLesson & { courses: Course[] }>> {
  const progress = await readProgress(client, memberId)
  if (!progress.success) return progress
  const { completed } = progress.data
  const list = await readCourses(client, { lessonIds: [lessonId] }, completed)
  if (!list.success) return list
  const next = await nextLesson(client, list.data, lessonId, completed)
  return next.success ? ok({ ...next.data, courses: list.data.courses }) : next
}
