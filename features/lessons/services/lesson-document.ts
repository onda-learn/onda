import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { readLessonExtras, type DraftReference } from '@/features/lessons/services/lesson-extras'
import { copyLesson, shareLesson, startLessonUpdate } from '@/features/lessons/services/lesson-sharing'
import { deleteDraft, stateOf, type MyLessonState } from '@/features/lessons/services/member-lessons'
import { requireAdmin } from '@/server/auth/require-admin'
import { prepareDocument, toFieldPath, type saveLessonSchema } from '@/server/lessons/lesson-document'
import {
  questionsShown,
  singleChoiceKeySchema,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  videoContentSchema,
} from '@/server/lessons/lesson-content'
import type { ImageFileFact } from '@/server/lessons/slide-image-refs'
import {
  validateLessonForPublication,
  type PublicationRule,
  type UnmetRule,
} from '@/server/lessons/validate-lesson-for-publication'
import { fail, ok, type Result } from '@/server/result'
import { defaultLocale } from '@/server/settings/default-locale'
import { sqlstates } from '@/server/sqlstates'
import type { Database, Json } from '@/server/supabase/database.types'

// A lesson as its author's own tool reads and writes it: one document, correct answers included. Every read and write goes
// through the member's client, so RLS decides.

type Client = SupabaseClient<Database>
export type ImageFacts = (contents: unknown[]) => Promise<Result<ImageFileFact[]>>
export type OwnFiles = (memberId: string, purpose: 'slide_image' | 'video', ids: string[]) => Promise<Result<string[]>>
type Unmet = { rule: PublicationRule; field: string }

export type Lesson = {
  id: string
  version: number
  status: MyLessonState
  note: string | null
  edition: number
  // The lesson that this draft updates.
  updates: string | null
  path: string
  title: string | null
  goal: string | null
  language: string
  activities: Record<string, unknown>[]
  flashcards: { front: string; back: string }[]
  notes: { id: string; text: string }[]
  references: DraftReference[]
  unmet: Unmet[]
}

const pathOf = (lessonId: string) => `/lessons/${lessonId}`
const unmetOf = (rules: UnmetRule[]) => rules.map((u) => ({ rule: u.rule, field: toFieldPath(u.at) }))
const stale = () =>
  fail('conflict', [
    {
      field: 'version',
      message: 'The draft changed since you read it. Read the lesson again and save with its version.',
    },
  ])
const locked = () =>
  fail('conflict', [
    {
      field: 'id',
      message: 'A shared or published lesson does not change here. Start an update of it, and save that instead.',
    },
  ])

function unavailable(where: string, error: { code?: string }): Result<never> {
  // A code only: an error message can hold row data.
  console.error(`lesson-document ${where} failed code=${error.code ?? 'unknown'}`)
  return fail('unavailable')
}

async function findLesson(client: Client, lessonId: string, author?: string) {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  const lesson = client
    .from('lessons')
    .select(
      'id, title, goal, content_language, version, status, declined_at, decline_note, submitted_at, edition, updates_lesson_id',
    )
    .eq('id', lessonId)
    .eq('is_deleted', false)
  const { data, error } = await (author ? lesson.eq('created_by', author) : lesson).maybeSingle()
  if (error) return unavailable('lesson', error)
  return data ? ok(data) : fail('not_found')
}

// The member's own lesson. Another member's lesson, shared or not, is not found here.
const ownLesson = (client: Client, memberId: string, lessonId: string) => findLesson(client, lessonId, memberId)

// The member's own lesson, or for an admin one that its author sent. RLS hides another member's draft from both.
async function sentOrOwnLesson(client: Client, memberId: string, lessonId: string) {
  const own = await ownLesson(client, memberId, lessonId)
  if (own.success || own.error !== 'not_found') return own
  const admin = await requireAdmin(client, memberId)
  if (!admin.success) return admin.error === 'not_admin' ? own : admin
  return findLesson(client, lessonId)
}

// The rows of one lesson. The lesson is read first, so a save in between shows as a stale version.
async function loadLesson(client: Client, memberId: string, lessonId: string, find = ownLesson) {
  const lesson = await find(client, memberId, lessonId)
  if (!lesson.success) return lesson
  const [activities, captions, questions, keys, extras] = await Promise.all([
    client
      .from('lesson_activities')
      .select('id, kind, title, description, is_optional, content, file_id, transcript')
      .eq('lesson_id', lessonId)
      .order('position'),
    client
      .from('lesson_captions')
      .select('activity_id, language, passages')
      .eq('lesson_id', lessonId)
      .order('language'),
    client.from('quiz_questions').select('id, activity_id, content').eq('lesson_id', lessonId).order('position'),
    client.from('quiz_question_keys').select('question_id, key').eq('lesson_id', lessonId),
    readLessonExtras(client, lessonId),
  ])
  for (const r of [activities, captions, questions, keys]) if (r.error) return unavailable('parts', r.error)
  if (extras.error) return unavailable('extras', extras.error)
  const keyOf = new Map(keys.data!.map((k) => [k.question_id, k.key]))
  return ok({
    ...lesson.data,
    ...extras.data,
    activities: activities.data!.map((a) => ({
      ...a,
      captions: captions.data!.filter((c) => c.activity_id === a.id),
      questions: questions
        .data!.filter((q) => q.activity_id === a.id)
        .map((q) => ({ id: q.id, content: q.content, key: keyOf.get(q.id) })),
    })),
  })
}
type Loaded = Extract<Awaited<ReturnType<typeof loadLesson>>, { success: true }>['data']

function activityView(a: Loaded['activities'][number]) {
  const part = { id: a.id, kind: a.kind, title: a.title, description: a.description, optional: a.is_optional }
  if (a.kind === 'video') {
    const content = videoContentSchema.safeParse(a.content).data
    return {
      ...part,
      source: content?.source === 'link' ? { link: content.url } : a.file_id ? { file: a.file_id } : null,
      transcript: a.transcript,
      captions: a.captions.map((c) => ({ language: c.language, text: c.passages })),
    }
  }
  if (a.kind === 'slides') {
    const slides = slidesContentSchema.safeParse(a.content).data?.slides ?? []
    return {
      ...part,
      slides: slides.map(({ image, ...slide }) =>
        image ? { ...slide, image: { fileId: image.file_id, alt: image.alt } } : slide,
      ),
    }
  }
  return {
    ...part,
    questionsShown: questionsShown(a.content),
    questions: a.questions.flatMap((q) => {
      const content = singleChoiceQuestionSchema.safeParse(q.content).data
      if (!content) return []
      const key = singleChoiceKeySchema.safeParse(q.key).data
      return [
        {
          id: q.id,
          prompt: content.prompt,
          choices: content.choices.map((c) => ({
            id: c.id,
            text: c.text,
            explanation: key?.explanations[c.id] ?? '',
            correct: c.id === key?.correct_choice_id,
          })),
        },
      ]
    }),
  }
}

export async function readLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  imageFacts: ImageFacts,
  find = ownLesson,
): Promise<Result<Lesson>> {
  const loaded = await loadLesson(client, memberId, lessonId, find)
  if (!loaded.success) return loaded
  const l = loaded.data
  const images = await imageFacts(l.activities.filter((a) => a.kind === 'slides').map((a) => a.content))
  if (!images.success) return images
  const unmet = validateLessonForPublication({
    title: l.title,
    goal: l.goal,
    imageFiles: images.data,
    activities: l.activities.map((a) => ({
      ...a,
      kind: a.kind as 'video' | 'slides' | 'quiz',
      isOptional: a.is_optional,
    })),
  })
  return ok({
    id: l.id,
    version: l.version,
    status: stateOf(l),
    note: l.decline_note,
    edition: l.edition,
    updates: l.updates_lesson_id,
    path: pathOf(l.id),
    title: l.title,
    goal: l.goal,
    language: l.content_language,
    activities: l.activities.map(activityView),
    flashcards: l.flashcards.map(({ front, back }) => ({ front, back })),
    notes: l.notes,
    references: l.references,
    unmet: unmetOf(unmet),
  })
}

// Reading alone reaches past the member's own lessons. Every write stays with the author.
export const showLesson = (client: Client, memberId: string, lessonId: string, imageFacts: ImageFacts) =>
  readLesson(client, memberId, lessonId, imageFacts, sentOrOwnLesson)

// The caller makes the id, so a repeat after a lost answer finds the same draft.
export async function createLesson(
  client: Client,
  memberId: string,
  input: { id: string; language?: string },
  imageFacts: ImageFacts,
): Promise<Result<Lesson>> {
  let language = input.language
  if (!language) {
    const member = await client.from('members').select('locale').eq('id', memberId).single()
    if (member.error) return unavailable('locale', member.error)
    // A member who never chose a language sees the installation's.
    language = member.data.locale ?? defaultLocale()
  }
  const { error } = await client.from('lessons').insert({ id: input.id, content_language: language })
  if (error?.code === '23514') return fail('invalid', [{ field: 'language', message: 'Not a language tag' }])
  if (error && error.code !== '23505') return unavailable('create', error)
  const stored = await readLesson(client, memberId, input.id, imageFacts)
  // The id is taken by a lesson that the member cannot see as their own.
  return error && !stored.success && stored.error === 'not_found' ? fail('conflict') : stored
}

export async function saveLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  { version, ...parts }: z.output<typeof saveLessonSchema>,
  reads: { imageFacts: ImageFacts; ownFiles: OwnFiles },
): Promise<Result<{ version: number; unmet: Unmet[] }>> {
  const loaded = await loadLesson(client, memberId, lessonId)
  if (!loaded.success) return loaded
  if (loaded.data.status !== 'draft') return locked()
  // Before the ids are checked: an old document may name items that are gone, and the cause is its age.
  if (loaded.data.version !== version) return stale()
  const prepared = prepareDocument({ version, ...parts }, loaded.data)
  if (!prepared.ok) return fail('invalid', prepared.issues)

  const added = [
    { purpose: 'slide_image', files: prepared.images, noun: 'picture' },
    { purpose: 'video', files: prepared.videos, noun: 'video' },
  ] as const
  const refused: { field: string; message: string }[] = []
  for (const { purpose, files, noun } of added) {
    if (files.length === 0) continue
    const own = await reads.ownFiles(memberId, purpose, [...new Set(files.map((f) => f.id))])
    if (!own.success) return own
    const sent = new Set(own.data)
    for (const { id, field } of files)
      if (!sent.has(id)) refused.push({ field, message: `Send the ${noun} first, then use the id that Onda returned` })
  }
  if (refused.length > 0) return fail('invalid', refused)

  const { data, error } = await client.rpc('save_lesson_document', {
    p_lesson_id: lessonId,
    p_version: version,
    p_document: prepared.document as Json,
  })
  if (error) {
    if (error.code === sqlstates.draftVersionStale) return stale()
    if (error.code === sqlstates.agentWriting)
      return fail('conflict', [
        {
          field: 'id',
          message: 'Mây is writing this draft. Wait until it finishes, then read the lesson and save again.',
        },
      ])
    // Shared or deleted since the read above.
    if (error.code === sqlstates.draftNotSavable) return locked()
    if (error.code === sqlstates.fileNotOwn)
      return fail('invalid', [
        { field: 'activities', message: 'Send the file first, then use the id that Onda returned' },
      ])
    // Text that cannot be stored: Postgres refuses U+0000 (22P05), PostgREST a lone surrogate (PGRST102).
    if (error.code === '22P05' || error.code === 'PGRST102')
      return fail('invalid', [{ field: 'body', message: 'The text holds a character that cannot be stored' }])
    // A limit that only the database measures.
    if (error.code === '23514') return fail('invalid', [{ field: 'body', message: 'A part is larger than its limit' }])
    return unavailable('save', error)
  }
  const after = await readLesson(client, memberId, lessonId, reads.imageFacts)
  return after.success ? ok({ version: data, unmet: after.data.unmet }) : after
}

// The open update of a lesson that left draft, made on the first call.
export async function startOwnUpdate(
  client: Client,
  memberId: string,
  lessonId: string,
  imageFacts: ImageFacts,
): Promise<Result<Lesson>> {
  const own = await ownLesson(client, memberId, lessonId)
  if (!own.success) return own
  if (own.data.status === 'draft')
    return fail('conflict', [{ field: 'id', message: 'This lesson is a draft. Save it instead.' }])
  const started = await startLessonUpdate(client, memberId, lessonId)
  return started.success ? readLesson(client, memberId, started.data.id, imageFacts) : started
}

// A repeat makes a second copy: the database picks the id.
export async function copyOwnLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  imageFacts: ImageFacts,
): Promise<Result<Lesson>> {
  const own = await ownLesson(client, memberId, lessonId)
  if (!own.success) return own
  if (own.data.status === 'draft')
    return fail('conflict', [
      { field: 'id', message: 'This lesson is a draft. Only a shared or published one is copied.' },
    ])
  const copied = await copyLesson(client, memberId, lessonId)
  return copied.success ? readLesson(client, memberId, copied.data.id, imageFacts) : copied
}

export async function shareOwnLesson(
  client: Client,
  memberId: string,
  lessonId: string,
  imageFacts: ImageFacts,
): Promise<Result<{ status: MyLessonState; path: string; updated: boolean }>> {
  const own = await ownLesson(client, memberId, lessonId)
  if (!own.success) return own
  if (own.data.status !== 'draft') return locked()
  const shared = await shareLesson(client, memberId, lessonId, imageFacts)
  if (!shared.success) return shared
  if (shared.data.outcome === 'unmet')
    return fail(
      'invalid',
      unmetOf(shared.data.unmet).map(({ rule, field }) => ({
        field,
        rule,
        message: 'This publication rule is not met',
      })),
    )
  const { outcome } = shared.data
  const target = own.data.updates_lesson_id
  if (!target)
    return ok({ status: outcome === 'published' ? 'published' : 'waiting', path: pathOf(lessonId), updated: false })
  if (outcome !== 'updated') return ok({ status: 'waiting', path: pathOf(target), updated: false })
  // The update is gone: the answer is about the lesson that took its content.
  const lesson = await ownLesson(client, memberId, target)
  if (!lesson.success) return lesson
  return ok({ status: stateOf(lesson.data), path: pathOf(target), updated: true })
}

export async function deleteLesson(client: Client, memberId: string, lessonId: string): Promise<Result<object>> {
  const own = await ownLesson(client, memberId, lessonId)
  if (!own.success) return own
  if (own.data.status !== 'draft') return locked()
  const deleted = await deleteDraft(client, memberId, lessonId)
  return deleted.success ? ok({}) : deleted
}
