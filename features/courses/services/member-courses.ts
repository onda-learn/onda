import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { themes } from '@/features/learning/theme'
import { stateOf, type MyLessonState } from '@/features/lessons/services/member-lessons'
import { titlePage } from '@/features/shared/title-page'
import type { ListQuery } from '@/server/api/list-query'
import { requireAdmin } from '@/server/auth/require-admin'
import { fail, ok, type Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'
import type { Database } from '@/server/supabase/database.types'

// A course as a member's own tool reads and changes it. Every read and write goes through the member's client, so RLS
// and the database functions decide.

type Client = SupabaseClient<Database>
export type OwnCovers = (memberId: string, purpose: 'course_cover', ids: string[]) => Promise<Result<string[]>>

// The database holds the same list.
const illustrations = [
  'palm',
  'falls',
  'beacon',
  'sailboat',
  'arch',
  'seaplane',
  'surfboard',
  'pier',
  'camp',
  'cabin',
  'summit',
  'backpack',
  'cable-car',
  'bridge',
  'compass',
  'aurora',
  'saturn',
  'earth',
  'mars',
  'rocket',
  'satellite',
  'comet',
  'rover',
  'galaxy',
] as const

const MAX_LECTURES = 50
const MAX_LESSONS = 500

const id = z.uuid().toLowerCase()
const title = z.string().trim().min(1).max(120)
const description = z.string().trim().max(500).nullable()
const theme = z.enum(themes)

export const createCourseSchema = z.strictObject({
  id,
  title,
  description: description.optional(),
  theme: theme.optional(),
})

export const changeCourseSchema = z
  .strictObject({
    title: title.optional(),
    description: description.optional(),
    theme: theme.optional(),
    cover: z
      .union([z.strictObject({ illustration: z.enum(illustrations) }), z.strictObject({ file: id })])
      .nullable()
      .optional(),
    quiz: z.boolean().optional(),
  })
  .refine((change) => Object.keys(change).length > 0, 'Name at least one field to change')

export const arrangementSchema = z.strictObject({
  lectures: z
    .array(z.strictObject({ id: id.optional(), title, lessons: z.array(id).max(MAX_LESSONS) }))
    .max(MAX_LECTURES)
    .refine(
      (lectures) => lectures.reduce((sum, l) => sum + l.lessons.length, 0) <= MAX_LESSONS,
      `A course takes at most ${MAX_LESSONS} lessons`,
    ),
})

export type Course = {
  id: string
  path: string
  title: string
  description: string | null
  theme: string
  cover: { illustration: string } | { file: string } | null
  quiz: boolean
  status: string
  audience: string
  owned: boolean
  featured: boolean
  lectures: { id: string; title: string; lessons: { id: string; title: string; status: MyLessonState }[] }[]
  opening: { state: 'waiting' | 'declined'; note: string | null } | null
  disabledNote: string | null
}

const notFound = () => fail('not_found')
const isId = (value: string) => z.uuid().safeParse(value).success

export function refused(where: string, error: { code?: string }): Result<never> {
  // Text that cannot be stored: Postgres refuses U+0000 (22P05), PostgREST a lone surrogate (PGRST102).
  if (error.code === '22P05' || error.code === 'PGRST102')
    return fail('invalid', [{ field: 'body', message: 'The text holds a character that cannot be stored' }])
  // Deleted or moved since the check before the write.
  if (error.code === sqlstates.courseMoveNotFound) return notFound()
  // A code only: an error message can hold row data.
  console.error(`member-courses ${where} failed code=${error.code ?? 'unknown'}`)
  return fail('unavailable')
}

// The row of a course that the member can read.
export async function readRow(client: Client, courseId: string) {
  if (!isId(courseId)) return notFound()
  const { data, error } = await client
    .from('courses')
    .select(
      'id, title, description, theme, cover_preset, cover_file_id, has_final_quiz, status, audience, is_featured, created_by, public_requested_at, public_declined_at, public_decline_note, disable_note',
    )
    .eq('id', courseId)
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) return refused('course', error)
  return data ? ok(data) : notFound()
}

// The course of a task that belongs to its owner and to every admin.
export async function managedCourse(client: Client, memberId: string, courseId: string) {
  const course = await readRow(client, courseId)
  if (!course.success || course.data.created_by === memberId) return course
  const admin = await requireAdmin(client, memberId)
  if (admin.success) return course
  return admin.error === 'not_admin' ? fail('forbidden') : admin
}

export async function loadCourse(client: Client, memberId: string, courseId: string): Promise<Result<Course>> {
  const course = await readRow(client, courseId)
  if (!course.success) return course
  const c = course.data
  const [member, lectures, placements] = await Promise.all([
    client.from('members').select('is_admin').eq('id', memberId).single(),
    client.from('lectures').select('id, title').eq('course_id', c.id).order('position'),
    client
      .from('lecture_lessons')
      .select('lecture_id, lessons!inner(id, title, status, declined_at, submitted_at, updates_lesson_id)')
      .eq('course_id', c.id)
      .eq('lessons.is_deleted', false)
      .order('position'),
  ])
  if (member.error) return refused('member', member.error)
  if (lectures.error) return refused('lectures', lectures.error)
  if (placements.error) return refused('placements', placements.error)

  const owned = c.created_by === memberId
  const manages = owned || member.data.is_admin
  const placed = lectures.data.map((l) => ({
    ...l,
    lessons: placements.data
      .filter((p) => p.lecture_id === l.id)
      .map(({ lessons }) => ({ id: lessons.id, title: lessons.title ?? '', status: stateOf(lessons) })),
  }))
  // An approval keeps the request time, so only an invited course still has an open request.
  const asked = manages && c.audience === 'invited' && c.public_requested_at
  return ok({
    id: c.id,
    path: `/courses/${c.id}`,
    title: c.title,
    description: c.description,
    theme: c.theme,
    cover: c.cover_preset ? { illustration: c.cover_preset } : c.cover_file_id ? { file: c.cover_file_id } : null,
    quiz: c.has_final_quiz,
    status: c.status,
    audience: c.audience,
    owned,
    featured: c.is_featured,
    lectures: manages ? placed : placed.filter((l) => l.lessons.length > 0),
    opening: asked ? { state: c.public_declined_at ? 'declined' : 'waiting', note: c.public_decline_note } : null,
    disabledNote: manages ? c.disable_note : null,
  })
}

export function pageCourses(client: Client, memberId: string, query: ListQuery) {
  return titlePage(async (after, limit) => {
    let rows = client
      .from('courses')
      .select('id, title, status, audience, created_by, created_at')
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })
      .order('id')
      .limit(limit)
    if (after) rows = rows.or(`created_at.lt."${after[0]}",and(created_at.eq."${after[0]}",id.gt.${after[1]})`)
    const { data, error } = await rows
    return error ? refused('list', error) : ok(data)
  }, query).then((page) =>
    page.success
      ? ok({
          items: page.data.items.map(({ id, title, status, audience, created_by }) => ({
            id,
            title,
            status,
            audience,
            owned: created_by === memberId,
          })),
          next: page.data.next,
        })
      : page,
  )
}

// The caller makes the id, so a repeat after a lost answer finds the same course.
export async function createCourse(
  client: Client,
  memberId: string,
  input: z.output<typeof createCourseSchema>,
): Promise<Result<Course>> {
  const { error } = await client.from('courses').insert(input)
  if (error && error.code !== '23505') return refused('create', error)
  const course = await loadCourse(client, memberId, input.id)
  if (!error) return course
  // Taken by a course that is not the member's, or by one they deleted. The answer does not say which.
  if (course.success) return course.data.owned ? course : fail('conflict')
  return course.error === 'not_found' ? fail('conflict') : course
}

export async function changeCourse(
  client: Client,
  memberId: string,
  courseId: string,
  { cover, quiz, ...fields }: z.output<typeof changeCourseSchema>,
  ownCovers: OwnCovers,
): Promise<Result<Course>> {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  const file = cover && 'file' in cover ? cover.file : null
  const badFile = () =>
    fail('invalid', [{ field: 'cover.file', message: 'Send the picture first, then use the id that Onda returned' }])
  // Checked before the first write, so a refused picture changes nothing.
  if (file && file !== course.data.cover_file_id) {
    const mine = await ownCovers(memberId, 'course_cover', [file])
    if (!mine.success) return mine
    if (mine.data.length === 0) return badFile()
  }
  const patch = { ...fields, ...(quiz === undefined ? {} : { has_final_quiz: quiz }) }
  if (Object.keys(patch).length > 0) {
    const { data, error } = await client.from('courses').update(patch).eq('id', courseId).select('id')
    if (error) return refused('change', error)
    if (data.length === 0) return notFound()
  }
  if (cover !== undefined) {
    const { error } = await client.rpc('set_course_cover', {
      p_course: courseId,
      // The function takes null for "no such cover"; the generated type does not say so.
      p_preset: (cover && 'illustration' in cover ? cover.illustration : null) as string,
      p_file: file as string,
    })
    if (error) return error.code === sqlstates.fileNotOwn ? badFile() : refused('cover', error)
  }
  return loadCourse(client, memberId, courseId)
}

export async function arrangeCourse(
  client: Client,
  memberId: string,
  courseId: string,
  { lectures }: z.output<typeof arrangementSchema>,
): Promise<Result<Course>> {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  const stored = await client.from('lectures').select('id').eq('course_id', courseId)
  if (stored.error) return refused('lectures', stored.error)

  const kept = new Set(stored.data.map((l) => l.id))
  const fieldOf = new Map<string, string>()
  const issues = []
  for (const [i, lecture] of lectures.entries()) {
    // A kept id is used once: a second use finds it gone.
    if (lecture.id && !kept.delete(lecture.id))
      issues.push({
        field: `lectures.${i}.id`,
        message: 'Use the id of a lecture of this course once, or leave it out for a new lecture',
      })
    for (const [j, lessonId] of lecture.lessons.entries()) {
      const field = `lectures.${i}.lessons.${j}`
      if (fieldOf.has(lessonId)) issues.push({ field, message: `The course holds lesson ${lessonId} twice` })
      else fieldOf.set(lessonId, field)
    }
  }
  if (issues.length > 0) return fail('invalid', issues)

  const { error } = await client.rpc('arrange_course', {
    p_course: courseId,
    p_lectures: lectures.map((l) => ({ ...l, id: l.id ?? crypto.randomUUID() })),
  })
  if (error?.code === sqlstates.lessonNotPlaceable)
    return fail('invalid', [
      {
        field: fieldOf.get(error.details) ?? 'lectures',
        message: `Lesson ${error.details} cannot be placed. Use a published lesson, or a shared one that the owner of the course wrote.`,
      },
    ])
  return error ? refused('arrange', error) : loadCourse(client, memberId, courseId)
}

const moves = {
  published: {
    fn: 'publish_course',
    refusals: { disabled: 'The course is disabled. An admin enables it first.' },
  },
  unpublished: {
    fn: 'unpublish_course',
    refusals: {
      draft: 'The course is a draft. Publish it first.',
      disabled: 'The course is disabled. An admin enables it first.',
    },
  },
} as const

// An agent repeats after a timeout, so a move that already happened answers the course again.
export async function moveCourse(
  client: Client,
  memberId: string,
  courseId: string,
  to: keyof typeof moves,
): Promise<Result<Course>> {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  const { fn, refusals } = moves[to]
  if (course.data.status !== to) {
    const message = (refusals as Record<string, string>)[course.data.status]
    if (message) return fail('conflict', [{ field: 'status', message }])
    const { error } = await client.rpc(fn, { p_course: courseId })
    if (error?.code === sqlstates.courseMoveNotFound) {
      // A request that overlapped this one may have made the move.
      const now = await readRow(client, courseId)
      if (!now.success || now.data.status !== to) return refused(to, error)
    } else if (error) return refused(to, error)
  }
  return loadCourse(client, memberId, courseId)
}

// The owner or an admin. The lessons stay.
export async function deleteCourse(client: Client, memberId: string, courseId: string): Promise<Result<object>> {
  const course = await readRow(client, courseId)
  if (!course.success) return course
  // The policy lets only those two write, so no row back means another member.
  const { data, error } = await client
    .from('courses')
    .update({ is_deleted: true })
    .eq('id', courseId)
    .eq('is_deleted', false)
    .select('id')
  if (error) return refused('delete', error)
  if (data.length > 0) return ok({})
  // Gone by now: a request that overlapped this one deleted it.
  const still = await readRow(client, courseId)
  return still.success ? fail('forbidden') : still
}

type CourseRow = Extract<Awaited<ReturnType<typeof readRow>>, { success: true }>['data']

const waits = (course: CourseRow) => !!course.public_requested_at && !course.public_declined_at

function openRefusal({ status, audience }: CourseRow) {
  const message =
    status === 'disabled'
      ? 'The course is disabled. An admin enables it first.'
      : status !== 'published'
        ? 'The course is not published. Publish it first.'
        : audience === 'everyone'
          ? 'The course is open to everyone already.'
          : null
  return message ? fail('conflict', [{ field: 'status', message }]) : null
}

// Asking again would move a waiting request to the back of the admins' list, so it is left as it is.
export async function askToOpen(client: Client, memberId: string, courseId: string): Promise<Result<Course>> {
  const course = await managedCourse(client, memberId, courseId)
  if (!course.success) return course
  const early = openRefusal(course.data)
  if (early) return early
  if (!waits(course.data)) {
    const { error } = await client.rpc('request_public_course', { p_course: courseId })
    if (error?.code === sqlstates.courseMoveNotFound) {
      // The course changed since the check.
      const now = await readRow(client, courseId)
      if (!now.success) return now
      const late = openRefusal(now.data)
      if (late) return late
      if (!waits(now.data)) return refused('ask to open', error)
    } else if (error) return refused('ask to open', error)
  }
  return loadCourse(client, memberId, courseId)
}
