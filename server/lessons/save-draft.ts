import { z } from 'zod'
import { sqlstates } from '../sqlstates.ts'
import type { Db } from '../agents/member-sql.ts'
import {
  activityLabelLimits,
  quizContentSchema,
  singleChoiceKeySchema,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  type Slide,
} from './lesson-content.ts'

// The one way to save a draft (ADR-0012 decision 8). The caller names which parts to replace; each part is independent.
// Validation is here, never in the database (ADR-0016). Relative `.ts` imports only: the worker imports this file.

export type QuestionInput = {
  // Given: the question keeps its id. Absent: the server assigns one.
  id?: string
  prompt: string
  // At most 4 choices, 2 at least. A choice may carry its id to keep it.
  choices: { id?: string; text: string; explanation: string }[]
  correctIndex: number
}

export const draftLimits = {
  flashcards: 10,
  flashcardFront: 200,
  flashcardBack: 500,
  notes: 3,
  noteChars: 6000,
  references: 5,
  referenceTitle: 120,
  referenceChars: 30_000,
} as const

// An absent field keeps its value. Null clears it.
// `optional`: a learner finishes the lesson without this activity.
export type ActivityLabel = { title?: string | null; description?: string | null; optional?: boolean }
// `questions_shown`: how many of the Quiz's questions one visit asks.
export type QuizLabel = ActivityLabel & { questions_shown?: number }

export type DraftParts = {
  basics?: { title?: string; goal?: string; contentLanguage?: string }
  // Slides in order. A slide with the `id` of an existing one keeps that slide's image when it names none; `image: null` removes it.
  slides?: Record<string, unknown>[]
  questions?: QuestionInput[]
  // The title, the description and `optional` of the draft's Slides and of its Quiz, and the Quiz's number of questions per visit.
  labels?: { slides?: ActivityLabel; quiz?: QuizLabel }
  // Replaces every flashcard of the draft, in order. An empty list removes them all.
  flashcards?: { front: string; back: string }[]
  // One change to the draft's notes per save.
  notes?: { add?: string; remove?: string }
}

type Args = {
  basics?: Record<string, string>
  slides?: { slides: Slide[] }
  questions?: { id: string; content: unknown; key: unknown }[]
  flashcards?: { id: string; front: string; back: string }[]
  notes?: { add: { id: string; text: string }[]; remove: string[] }
  labels?: { slides?: ActivityLabel; quiz?: QuizLabel }
}

export const basicsSchema = z.strictObject({
  title: z.string().trim().min(1).max(120).optional(),
  goal: z.string().trim().min(1).max(500).optional(),
  contentLanguage: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
    .optional(),
})

export const questionSchema = z.strictObject({
  id: z.uuid().optional(),
  prompt: z.string().trim().min(1).max(500),
  choices: z
    .array(
      z.strictObject({
        id: z.uuid().optional(),
        text: z.string().trim().min(1).max(300),
        explanation: z.string().trim().min(1).max(600),
      }),
    )
    .min(2)
    .max(4),
  correctIndex: z.number().int().min(0),
})

export const flashcardsSchema = z
  .array(
    z.strictObject({
      front: z.string().trim().min(1).max(draftLimits.flashcardFront),
      back: z.string().trim().min(1).max(draftLimits.flashcardBack),
    }),
  )
  .max(draftLimits.flashcards)

export const notesSchema = z.strictObject({
  add: z.string().trim().min(1).max(draftLimits.noteChars).optional(),
  remove: z.uuid().optional(),
})

export const labelSchema = z.strictObject({
  title: z.string().trim().min(1).max(activityLabelLimits.title).nullable().optional(),
  description: z.string().trim().min(1).max(activityLabelLimits.description).nullable().optional(),
  optional: z.boolean().optional(),
})
const labelsSchema = z.strictObject({
  slides: labelSchema.optional(),
  quiz: labelSchema.extend(quizContentSchema.shape).optional(),
})

const describe = (error: z.ZodError) =>
  error.issues.map((i) => `${i.path.join('.') || 'value'}: ${i.message}`).slice(0, 5)

// Checks the parts and builds the arguments of `public.save_lesson_draft`. `current` is the lesson's slides now, so a slide that
// the caller keeps by id keeps its image.
export function prepareDraft(
  parts: DraftParts,
  current: Slide[],
): { ok: true; args: Args } | { ok: false; issues: string[] } {
  const args: Args = {}
  if (parts.basics) {
    const basics = basicsSchema.safeParse(parts.basics)
    if (!basics.success) return { ok: false, issues: describe(basics.error) }
    const { contentLanguage, ...rest } = basics.data
    args.basics = { ...rest, ...(contentLanguage ? { content_language: contentLanguage } : {}) }
  }
  if (parts.slides) {
    const images = new Map(current.flatMap((s) => (s.image ? [[s.id, s.image] as const] : [])))
    const next = parts.slides.map((slide) => {
      const kept = typeof slide.id === 'string' ? images.get(slide.id) : undefined
      // `image: null` removes the picture; no `image` keeps the stored one.
      const { image, ...rest } = slide
      return {
        ...rest,
        id: typeof slide.id === 'string' ? slide.id : crypto.randomUUID(),
        ...(image === null ? {} : image !== undefined ? { image } : kept ? { image: kept } : {}),
      }
    })
    const slides = slidesContentSchema.safeParse({ slides: next })
    if (!slides.success) return { ok: false, issues: describe(slides.error) }
    args.slides = slides.data
  }
  if (parts.questions) {
    const questions: NonNullable<Args['questions']> = []
    for (const [i, input] of parts.questions.entries()) {
      const q = questionSchema.safeParse(input)
      if (!q.success) return { ok: false, issues: describe(q.error).map((m) => `question ${i + 1} ${m}`) }
      const { prompt, correctIndex } = q.data
      const choices = q.data.choices.map((c) => ({
        id: c.id ?? crypto.randomUUID(),
        text: c.text,
        explanation: c.explanation,
      }))
      const correct = choices[correctIndex]
      if (!correct) return { ok: false, issues: [`question ${i + 1} correctIndex: must name one of the choices`] }
      const content = singleChoiceQuestionSchema.safeParse({
        prompt,
        choices: choices.map(({ id, text }) => ({ id, text })),
      })
      const key = singleChoiceKeySchema.safeParse({
        correct_choice_id: correct.id,
        explanations: Object.fromEntries(choices.map((c) => [c.id, c.explanation])),
      })
      if (!content.success || !key.success)
        return {
          ok: false,
          issues: describe((content.success ? key : content).error!).map((m) => `question ${i + 1} ${m}`),
        }
      questions.push({ id: q.data.id ?? crypto.randomUUID(), content: content.data, key: key.data })
    }
    if (new Set(questions.map((q) => q.id)).size !== questions.length)
      return { ok: false, issues: ['questions: ids must differ'] }
    args.questions = questions
  }
  if (parts.flashcards) {
    const flashcards = flashcardsSchema.safeParse(parts.flashcards)
    if (!flashcards.success) return { ok: false, issues: describe(flashcards.error).map((m) => `flashcards ${m}`) }
    args.flashcards = flashcards.data.map((card) => ({ id: crypto.randomUUID(), ...card }))
  }
  if (parts.notes) {
    const notes = notesSchema.safeParse(parts.notes)
    if (!notes.success) return { ok: false, issues: describe(notes.error).map((m) => `notes ${m}`) }
    const { add, remove } = notes.data
    args.notes = { add: add ? [{ id: crypto.randomUUID(), text: add }] : [], remove: remove ? [remove] : [] }
  }
  if (parts.labels) {
    const labels = labelsSchema.safeParse(parts.labels)
    if (!labels.success) return { ok: false, issues: describe(labels.error).map((m) => `labels.${m}`) }
    args.labels = labels.data
  }
  return { ok: true, args }
}

export type SaveResult =
  | { success: true; data: { version: number } }
  | { success: false; error: 'not_found' | 'conflict' | 'invalid' | 'unavailable'; issues?: string[] }

// Saves as the member behind `db`, so RLS decides. `version` is the one the caller read. In one transaction: the slides now, the
// checks, the save. A stale version is `conflict`; a draft that is not the member's, or that has left draft, is `not_found`.
export async function saveDraft(
  db: <T>(fn: (tx: Db) => Promise<T>) => Promise<T>,
  lessonId: string,
  version: number,
  parts: DraftParts,
): Promise<SaveResult> {
  try {
    return await db(async (tx) => {
      const [deck] = parts.slides
        ? await tx`select content from public.lesson_activities where lesson_id = ${lessonId} and kind = 'slides' order by position limit 1`
        : []
      const parsed = slidesContentSchema.safeParse(deck?.content)
      const prepared = prepareDraft(parts, parsed.success ? parsed.data.slides : [])
      if (!prepared.ok) return { success: false, error: 'invalid', issues: prepared.issues } as const
      const { args } = prepared
      if (args.notes) {
        // No row for a stale or unsavable draft: the function then refuses it with its own code.
        const [held] = await tx`
          select count(s.id)::int as notes, count(s.id) filter (where s.id = any(${args.notes.remove}::uuid[]))::int as found
          from public.lessons l
          left join public.lesson_sources s on s.lesson_id = l.id and s.kind = 'note'
          where l.id = ${lessonId} and l.version = ${version} and l.status = 'draft' and not l.is_deleted
          group by l.id`
        if (held) {
          if (held.found < args.notes.remove.length)
            return { success: false, error: 'invalid', issues: ['That note is not in this draft.'] } as const
          if (held.notes - held.found + args.notes.add.length > draftLimits.notes)
            return {
              success: false,
              error: 'invalid',
              issues: [`A draft holds at most ${draftLimits.notes} notes. Remove one first.`],
            } as const
        }
      }
      // A title needs something to name: a part saved before, or in this call.
      const unnamed = (['slides', 'quiz'] as const).filter(
        (kind) => args.labels?.[kind] && !(kind === 'slides' ? args.slides : args.questions),
      )
      if (unnamed.length > 0) {
        const held =
          await tx`select distinct kind from public.lesson_activities where lesson_id = ${lessonId} and kind = any(${unnamed})`
        const missing = unnamed.find((kind) => !held.some((h) => h.kind === kind))
        if (missing)
          return {
            success: false,
            error: 'invalid',
            issues: [`labels.${missing}: the draft has no ${missing} yet`],
          } as const
      }
      const json = (value: unknown) => (value === undefined ? null : tx.json(value as never))
      const [row] =
        await tx`select public.save_lesson_draft(${lessonId}, ${version}, ${json(args.basics)}, ${json(args.slides)}, ${json(args.questions)}, ${json(args.flashcards)}, ${json(args.notes)}, ${json(args.labels)}) as version`
      return { success: true, data: { version: row!.version as number } } as const
    })
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === sqlstates.draftVersionStale) return { success: false, error: 'conflict' }
    if (code === sqlstates.draftNotSavable) return { success: false, error: 'not_found' }
    // A code only: an error message can hold row data.
    console.error(`save-draft failed code=${code ?? 'unknown'}`)
    return { success: false, error: 'unavailable' }
  }
}
