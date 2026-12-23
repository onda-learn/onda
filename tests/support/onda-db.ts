import { isDeepStrictEqual } from 'node:util'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { localStack } from '@/tests/support/stack'

// Integration helpers: role users, fixtures and per-caller checks. Tests create fresh rows and keep them (ADR-0018).
const stack = localStack()
const options = { auth: { persistSession: false, autoRefreshToken: false } }

export const service = createClient(stack.url, stack.secretKey, options)

export const who = ['admin', 'member', 'other', 'suspended', 'removed', 'anon'] as const
export type Who = (typeof who)[number]
export type Caller = { client: SupabaseClient; id: string }
export type Callers = Record<Who, Caller>
export type Row = Record<string, unknown>

type MemberState = {
  is_admin?: boolean
  status?: 'active' | 'suspended'
  is_deleted?: boolean
  display_name?: string
  nickname?: string
  locale?: string
}

export async function setMember(id: string, state: MemberState) {
  const { error } = await service.from('members').update(state).eq('id', id)
  if (error) throw new Error(`setMember: ${error.message}`)
}

// Creates an Auth user through the Admin API, signs in as the app does, then applies the state.
export async function newCaller(state: MemberState = {}): Promise<Caller> {
  const email = `it-${crypto.randomUUID()}@example.test`
  const password = crypto.randomUUID()
  const created = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error || !created.data.user) throw new Error(`createUser: ${created.error?.message}`)
  const client = createClient(stack.url, stack.publishableKey, options)
  const signedIn = await client.auth.signInWithPassword({ email, password })
  if (signedIn.error) throw new Error(`signIn: ${signedIn.error.message}`)
  if (Object.keys(state).length > 0) await setMember(created.data.user.id, state)
  return { client, id: created.data.user.id }
}

export const signedOut = (): Caller => ({ client: createClient(stack.url, stack.publishableKey, options), id: '' })

export async function callers(): Promise<Callers> {
  const [admin, member, other, suspended, removed] = await Promise.all([
    newCaller({ is_admin: true }),
    newCaller(),
    newCaller(),
    newCaller({ status: 'suspended' }),
    newCaller({ is_deleted: true }),
  ])
  return { admin, member, other, suspended, removed, anon: signedOut() }
}

const forEachCaller = async (c: Callers, fn: (caller: Caller, name: Who) => Promise<boolean>) =>
  Object.fromEntries(await Promise.all(who.map(async (name) => [name, await fn(c[name], name)] as const))) as Record<
    Who,
    boolean
  >

// --- service-side reads and writes ---

export async function insert(table: string, row: Row): Promise<Row> {
  const { data, error } = await service.from(table).insert(row).select().single()
  if (error) throw new Error(`insert ${table}: ${error.message}`)
  return data as Row
}

export async function update(table: string, key: Row, patch: Row) {
  const { error } = await service.from(table).update(patch).match(key)
  if (error) throw new Error(`update ${table}: ${error.message}`)
}

export async function stored(table: string, key: Row): Promise<Row | null> {
  const { data, error } = await service.from(table).select().match(key).maybeSingle()
  if (error) throw new Error(`stored ${table}: ${error.message}`)
  return data as Row | null
}

// --- per-caller checks: each returns whether the caller succeeded ---

export async function canRead(caller: Caller, table: string, key: Row) {
  const { data } = await caller.client.from(table).select().match(key)
  return (data?.length ?? 0) > 0
}

export const readers = (c: Callers, table: string, key: Row) =>
  forEachCaller(c, (caller) => canRead(caller, table, key))

// The write counts as allowed only when the stored row shows it.
export async function canInsert(caller: Caller, table: string, row: Row, key: Row) {
  await caller.client.from(table).insert(row)
  return (await stored(table, key)) !== null
}

export async function canUpdate(caller: Caller, table: string, key: Row, patch: Row) {
  await caller.client.from(table).update(patch).match(key)
  const row = await stored(table, key)
  return row !== null && Object.entries(patch).every(([k, v]) => isDeepStrictEqual(row[k], v))
}

export async function canDelete(caller: Caller, table: string, key: Row) {
  await caller.client.from(table).delete().match(key)
  return (await stored(table, key)) === null
}

// Runs one write per caller, each on its own fresh row from `make`.
export const inserters = (c: Callers, table: string, make: () => Promise<{ row: Row; key: Row }>) =>
  forEachCaller(c, async (caller) => {
    const { row, key } = await make()
    return canInsert(caller, table, row, key)
  })

export const updaters = (c: Callers, table: string, make: () => Promise<Row>, patch: Row) =>
  forEachCaller(c, async (caller) => canUpdate(caller, table, await make(), patch))

export const deleters = (c: Callers, table: string, make: () => Promise<Row>) =>
  forEachCaller(c, async (caller) => canDelete(caller, table, await make()))

export const only = (...allowed: Who[]) =>
  Object.fromEntries(who.map((w) => [w, allowed.includes(w)])) as Record<Who, boolean>
export const activeMembers = only('admin', 'member', 'other')

// --- fixtures, written through the service client ---

export const videoContent = { source: 'link', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', provider: 'youtube' }
export const questionContent = () => ({
  prompt: 'Pick one',
  choices: [
    { id: crypto.randomUUID(), text: 'A' },
    { id: crypto.randomUUID(), text: 'B' },
  ],
})

export const draftLesson = async (extra: Row = {}) =>
  (await insert('lessons', { title: 'Lesson', goal: 'Goal', content_language: 'en', ...extra })).id as string

export async function publish(lessonId: string, publisherId: string) {
  await update(
    'lessons',
    { id: lessonId },
    { status: 'published', published_at: new Date().toISOString(), published_by: publisherId },
  )
}

// The owner connection moves a lesson to `shared`, as the function of a later story will.
export const share = (lessonId: string) =>
  update('lessons', { id: lessonId }, { status: 'shared', shared_at: new Date().toISOString() })

export async function newFile(purpose: 'video' | 'source_document' = 'video') {
  return (await insert('files', { purpose, filename: 'a.mp4', media_type: 'video/mp4', size_bytes: 10 })).id as string
}

export type Tree = { lessonId: string; videoId: string; quizId: string; questionId: string; sourceId: string }

// A lesson with a Video, a Quiz with one question and its key, and one note.
// `authorId` is the lesson's author. Without one the lesson has no author, so no member reads it while it is a draft.
export async function lessonTree(
  state: { authorId?: string; publishedBy?: string; shared?: boolean; deleted?: boolean } = {},
): Promise<Tree> {
  const lessonId = await draftLesson(state.authorId ? { created_by: state.authorId } : {})
  const videoId = (
    await insert('lesson_activities', { lesson_id: lessonId, kind: 'video', position: 1, content: videoContent })
  ).id as string
  const quizId = (await insert('lesson_activities', { lesson_id: lessonId, kind: 'quiz', position: 2 })).id as string
  const content = questionContent()
  const questionId = (
    await insert('quiz_questions', {
      activity_id: quizId,
      lesson_id: lessonId,
      kind: 'single_choice',
      position: 1,
      content,
    })
  ).id as string
  await insert('quiz_question_keys', {
    question_id: questionId,
    lesson_id: lessonId,
    key: {
      correct_choice_id: content.choices[0]!.id,
      explanations: { [content.choices[0]!.id]: 'Yes', [content.choices[1]!.id]: 'No' },
    },
  })
  const sourceId = (await insert('lesson_sources', { lesson_id: lessonId, kind: 'note', content: { text: 'Note' } }))
    .id as string
  if (state.shared) await share(lessonId)
  if (state.publishedBy) await publish(lessonId, state.publishedBy)
  if (state.deleted) await update('lessons', { id: lessonId }, { is_deleted: true })
  return { lessonId, videoId, quizId, questionId, sourceId }
}

// A flashcard of a lesson, written through the service client.
export const newFlashcard = async (lessonId: string, position = 1, extra: Row = {}) =>
  (
    await insert('lesson_flashcards', {
      lesson_id: lessonId,
      position,
      front: `Front ${position}`,
      back: `Back ${position}`,
      ...extra,
    })
  ).id as string

// A caption track of a draft lesson's Video, written through the service client.
export const newCaptions = async (
  t: { lessonId: string; videoId: string },
  language = 'vi',
  passages: unknown = [{ start: 0, text: 'Xin chào.' }],
) =>
  (await insert('lesson_captions', { lesson_id: t.lessonId, activity_id: t.videoId, language, passages })).id as string

export type CourseTree = { courseId: string; lectureId: string; placementId: string }

export async function courseTree(
  lessonId: string,
  state: { published?: boolean; deleted?: boolean } = {},
): Promise<CourseTree> {
  const courseId = (await insert('courses', { title: 'Course', status: state.published ? 'published' : 'draft' }))
    .id as string
  const lectureId = (await insert('lectures', { course_id: courseId, title: 'Lecture', position: 1 })).id as string
  const placementId = (
    await insert('lecture_lessons', { lecture_id: lectureId, course_id: courseId, lesson_id: lessonId, position: 1 })
  ).id as string
  if (state.deleted) await update('courses', { id: courseId }, { is_deleted: true })
  return { courseId, lectureId, placementId }
}

// Refusals surface as a Postgres error code, read through the client.
export async function errorCode(q: PromiseLike<{ error: { code?: string } | null }>) {
  const { error } = await q
  return error?.code ?? null
}

// Makes every review item of a member due now, without waiting a day. A test that needs a clock moved uses the injected clock instead.
export async function makeReviewItemsDue(memberId: string) {
  const { error } = await service
    .from('review_items')
    .update({ due_at: new Date(Date.now() - 60_000).toISOString() })
    .eq('member_id', memberId)
  if (error) throw new Error(`makeReviewItemsDue: ${error.message}`)
}
