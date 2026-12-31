import { z } from 'zod'
import type { Db } from './member-sql.ts'
import {
  activityLabelLimits,
  MAX_QUESTIONS_SHOWN,
  questionsShown,
  slideSchema,
  slidesContentSchema,
} from '../lessons/lesson-content.ts'
import { draftLimits, saveDraft, type DraftParts, type SaveResult } from '../lessons/save-draft.ts'
import { generateSlideImage } from '../privileged/slide-images.ts'
import { createWorkerServiceClient } from '../privileged/worker-service-client.ts'
import { isImageModelConfigured } from './gateway.ts'
import { defineTool, ToolError, type BodyContext } from './tool.ts'

// The tools of the author agent (E11-REQ-22 to 27). Each acts as the member, and the lesson comes from the conversation: the
// model names none. None shares, publishes, deletes or copies a lesson.

const draftOf = (ctx: BodyContext) => {
  if (!ctx.conversation.lessonId) throw new ToolError('no_lesson', 'This conversation is not about a draft.')
  return ctx.conversation.lessonId
}

// The model writes the text of every layout. A slide may carry the `id` it was read with, to keep that slide and its picture: the
// model never names a file. An `image` slide has its picture from an upload or from `generate_slide_image`, so one the model
// writes without a kept id has no picture and is refused.
const layouts: z.ZodObject<z.ZodRawShape>[] = slideSchema.options
const textLayouts = layouts.map((o) => o.omit({ image: true }).extend({ id: z.uuid().optional() }))
const modelSlide = z.discriminatedUnion(
  'layout',
  textLayouts as [(typeof textLayouts)[number], ...(typeof textLayouts)[number][]],
)

// The learner screen shows its own verdict, so the model's explanation must not open with one.
export const opensWithVerdict = (text: string) =>
  /^(?:đúng|sai|correct|incorrect|wrong|right)(?![\p{L}])/iu.test(text.trim())

const version = z.number().int().min(1).describe('The version from read_draft, or from the last tool that saved.')

// What the author's Slides or Quiz is called, and whether a learner may skip it.
const label = {
  title: z
    .string()
    .trim()
    .min(1)
    .max(activityLabelLimits.title)
    .nullable()
    .optional()
    .describe('What this part is called. Absent keeps it, null removes it.'),
  description: z
    .string()
    .trim()
    .min(1)
    .max(activityLabelLimits.description)
    .nullable()
    .optional()
    .describe('What this part covers, in one short sentence. Absent keeps it, null removes it.'),
  is_optional: z
    .boolean()
    .optional()
    .describe(
      'True: a learner finishes the lesson without this part. One part must stay required. Set it only when the author asks. Absent keeps it.',
    ),
}
type Named = { title?: string | null; description?: string | null; is_optional?: boolean }
const labelOf = ({ title, description, is_optional }: Named) =>
  title === undefined && description === undefined && is_optional === undefined
    ? undefined
    : {
        ...(title === undefined ? {} : { title }),
        ...(description === undefined ? {} : { description }),
        ...(is_optional === undefined ? {} : { optional: is_optional }),
      }
// What a save of the label alone changed, for the summary.
const namedOf = ({ title, description, is_optional }: Named, part: string) =>
  [
    (title !== undefined || description !== undefined) && `title and description of the ${part}`,
    is_optional !== undefined && `${part} ${is_optional ? 'optional' : 'required'}`,
  ]
    .filter(Boolean)
    .join(', ')

const outcomeOf = (result: SaveResult, summary: string) => {
  if (result.success) return { version: result.data.version, saved: summary }
  if (result.error === 'conflict')
    throw new ToolError(
      'stale_version',
      'The draft changed since you read it. Call read_draft again, then repeat the change.',
    )
  if (result.error === 'invalid') throw new ToolError('invalid_content', `Not saved. ${result.issues?.join('; ')}`)
  if (result.error === 'not_found') throw new ToolError('not_found', 'The draft is not available to you.')
  throw new Error('save failed')
}

// Only the member's own draft: a shared lesson of someone else is readable to them, and is not theirs to change.
const ownDraft = async (tx: Db, ctx: BodyContext, lessonId: string) => {
  const [lesson] =
    await tx`select version, title, goal from public.lessons where id = ${lessonId} and created_by = ${ctx.member.id} and status = 'draft' and not is_deleted`
  if (!lesson) throw new ToolError('not_found', 'The draft is not available to you.')
  return lesson
}

const readDraft = defineTool({
  key: 'read_draft',
  description:
    'Read the draft as it is now: its version, title, goal, the title and the description of the slides and of the quiz, `slides_optional` and `quiz_optional` (a learner finishes the lesson without that part), `questions_shown` (how many quiz questions one learner gets each time), slides (each with an id), quiz questions with the correct choice and the explanations, flashcards, and notes (each with an id and its opening words). Call it before each change.',
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 10,
  maxResultChars: 24_000,
  run: async (_args, ctx) => {
    const lessonId = draftOf(ctx)
    return ctx.db(async (tx) => {
      const [lesson, activities, questions, flashcards, notes] = await Promise.all([
        ownDraft(tx, ctx, lessonId),
        tx`select id, kind, title, description, is_optional, content from public.lesson_activities where lesson_id = ${lessonId} order by position`,
        tx`select q.id, q.activity_id, q.content, k.key from public.quiz_questions q left join public.quiz_question_keys k on k.question_id = q.id where q.lesson_id = ${lessonId} order by q.position`,
        tx`select front, back from public.lesson_flashcards where lesson_id = ${lessonId} order by position`,
        tx`select id, left(content->>'text', 80) as opening from public.lesson_sources where lesson_id = ${lessonId} and kind = 'note' order by created_at, id`,
      ])
      const deck = activities.find((a) => a.kind === 'slides')
      const quiz = activities.find((a) => a.kind === 'quiz')
      const slides = slidesContentSchema.safeParse(deck?.content)
      return {
        version: lesson.version,
        title: lesson.title,
        goal: lesson.goal,
        slides_label: { title: deck?.title ?? null, description: deck?.description ?? null },
        quiz_label: { title: quiz?.title ?? null, description: quiz?.description ?? null },
        slides_optional: deck?.is_optional ?? false,
        quiz_optional: quiz?.is_optional ?? false,
        questions_shown: questionsShown(quiz?.content),
        slides: slides.success
          ? slides.data.slides.map(({ image, ...slide }) => (image ? { ...slide, has_image: true } : slide))
          : [],
        // A save writes to the first quiz only.
        questions: questions
          .filter((q) => q.activity_id === quiz?.id)
          .map((q) => {
            const content = q.content as { prompt: string; choices: { id: string; text: string }[] }
            const key = q.key as { correct_choice_id: string; explanations: Record<string, string> } | null
            return {
              prompt: content.prompt,
              choices: content.choices.map((c) => ({
                text: c.text,
                correct: c.id === key?.correct_choice_id,
                explanation: key?.explanations[c.id] ?? '',
              })),
            }
          }),
        flashcards: flashcards.map(({ front, back }) => ({ front, back })),
        notes: notes.map(({ id, opening }) => ({ id, opening })),
      }
    })
  },
})

const readNotes = defineTool({
  key: 'read_notes',
  description: "Read the full text of the draft's notes, oldest first. Each note has the id that remove_note takes.",
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 4,
  maxResultChars: 24_000,
  run: async (_args, ctx) => {
    const lessonId = draftOf(ctx)
    return ctx.db(async (tx) => {
      await ownDraft(tx, ctx, lessonId)
      const notes =
        await tx`select id, content->>'text' as text from public.lesson_sources where lesson_id = ${lessonId} and kind = 'note' order by created_at, id`
      return { notes: notes.map(({ id, text }) => ({ id, text })) }
    })
  },
})

const setLessonBasics = defineTool({
  key: 'set_lesson_basics',
  description:
    'Set the title (at most 120 characters) and the goal (at most 500 characters) of the draft. Send only what changes.',
  level: 'write',
  schema: z.strictObject({
    version,
    title: z.string().trim().min(1).max(120).optional(),
    goal: z.string().trim().min(1).max(500).optional(),
  }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, title, goal }, ctx) => {
    if (title === undefined && goal === undefined)
      throw new ToolError('invalid_content', 'Send a title, a goal or both.')
    const parts: DraftParts = {
      basics: { ...(title === undefined ? {} : { title }), ...(goal === undefined ? {} : { goal }) },
    }
    return outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, parts), 'title and goal')
  },
})

const setSlides = defineTool({
  key: 'set_slides',
  description:
    'Change the list of slides: the first draft, or adding, removing or reordering slides. To change the text of a slide that stays, use set_slide instead. Replaces all the slides of the draft with this ordered list, 1 to 10 slides. Pass the id from read_draft to keep a slide you do not rewrite, with its image if it has one; a slide with no id is new. A slide left out is deleted. Layout `image` is only for a slide that already has an image: pass its id. It can also set the title and the description of the slides as a whole, and `is_optional`: send no `slides` to change only those.',
  level: 'write',
  schema: z.strictObject({ version, slides: z.array(modelSlide).min(1).max(10).optional(), ...label }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, slides, ...named }, ctx) => {
    const slidesLabel = labelOf(named)
    if (!slides && !slidesLabel)
      throw new ToolError('invalid_content', 'Send slides, a title, a description or is_optional.')
    return outcomeOf(
      await saveDraft(ctx.db, draftOf(ctx), read, {
        ...(slides ? { slides } : {}),
        ...(slidesLabel ? { labels: { slides: slidesLabel } } : {}),
      }),
      [slides && `${slides.length} slides`, namedOf(slides ? { is_optional: named.is_optional } : named, 'slides')]
        .filter(Boolean)
        .join(', '),
    )
  },
})

const setSlide = defineTool({
  key: 'set_slide',
  description:
    'Rewrite one existing slide, by its id from read_draft. Use it to change the text of a slide; every other slide stays as it is, and the slide keeps its image. To add, remove or reorder slides, use set_slides.',
  level: 'write',
  schema: z.strictObject({ version, slide_id: z.uuid(), slide: modelSlide }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, slide_id, slide }, ctx) => {
    const lessonId = draftOf(ctx)
    const slides = await ctx.db(async (tx) => {
      await ownDraft(tx, ctx, lessonId)
      const [deck] =
        await tx`select content from public.lesson_activities where lesson_id = ${lessonId} and kind = 'slides' order by position limit 1`
      const parsed = slidesContentSchema.safeParse(deck?.content)
      return parsed.success ? parsed.data.slides : []
    })
    const at = slides.findIndex((s) => s.id === slide_id)
    if (at < 0) throw new ToolError('slide_not_found', 'The draft has no slide with that id. Call read_draft.')
    // The slide keeps its place and its id; an omitted image is the stored one (saveDraft).
    const next = slides.map((s, i) => (i === at ? { ...slide, id: slide_id } : s))
    return outcomeOf(await saveDraft(ctx.db, lessonId, read, { slides: next }), `slide ${at + 1}`)
  },
})

const setQuiz = defineTool({
  key: 'set_quiz',
  description:
    'Replace the whole quiz: 1 to 5 questions, each with 2 to 4 choices, an explanation for every choice (the reason only: never open it with a verdict word such as Đúng, Sai, Correct or Wrong, because the learner screen shows its own verdict), and `correct_index`, the 0-based place of the correct choice. It can also set the title and the description of the quiz, `is_optional` and `questions_shown`: send no `questions` to change only those.',
  level: 'write',
  schema: z.strictObject({
    version,
    questions: z
      .array(
        z.strictObject({
          prompt: z.string().trim().min(1).max(500),
          choices: z
            .array(
              z.strictObject({
                text: z.string().trim().min(1).max(300),
                explanation: z
                  .string()
                  .trim()
                  .min(1)
                  .max(600)
                  .refine(
                    (e) => !opensWithVerdict(e),
                    'Give the reason only: an explanation never opens with Đúng, Sai, Correct or Wrong.',
                  ),
              }),
            )
            .min(2)
            .max(4),
          correct_index: z.number().int().min(0).max(3),
        }),
      )
      .min(1)
      .max(5)
      .optional(),
    questions_shown: z
      .number()
      .int()
      .min(1)
      .max(MAX_QUESTIONS_SHOWN)
      .optional()
      .describe(
        'How many of the questions one learner gets each time, drawn at random. Absent keeps it; a new quiz asks 1.',
      ),
    ...label,
  }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, questions, questions_shown, ...named }, ctx) => {
    const text = labelOf(named)
    const quizLabel =
      text || questions_shown !== undefined
        ? { ...text, ...(questions_shown === undefined ? {} : { questions_shown }) }
        : undefined
    if (!questions && !quizLabel)
      throw new ToolError('invalid_content', 'Send questions, a title, a description, is_optional or questions_shown.')
    const saved = [
      questions && `${questions.length} questions`,
      namedOf(questions ? { is_optional: named.is_optional } : named, 'quiz'),
      questions_shown !== undefined && `${questions_shown} questions per visit`,
    ]
    return outcomeOf(
      await saveDraft(ctx.db, draftOf(ctx), read, {
        ...(questions
          ? { questions: questions.map(({ correct_index, ...q }) => ({ ...q, correctIndex: correct_index })) }
          : {}),
        ...(quizLabel ? { labels: { quiz: quizLabel } } : {}),
      }),
      saved.filter(Boolean).join(', '),
    )
  },
})

const setFlashcards = defineTool({
  key: 'set_flashcards',
  description: `Replace all the flashcards of the draft with this ordered list, 0 to ${draftLimits.flashcards} cards, each with a front and a back. An empty list removes them all.`,
  level: 'write',
  schema: z.strictObject({
    version,
    flashcards: z
      .array(
        z.strictObject({
          front: z.string().trim().min(1).max(draftLimits.flashcardFront),
          back: z.string().trim().min(1).max(draftLimits.flashcardBack),
        }),
      )
      .max(draftLimits.flashcards),
  }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, flashcards }, ctx) =>
    outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, { flashcards }), `${flashcards.length} flashcards`),
})

const addNote = defineTool({
  key: 'add_note',
  description: `Add one note to the draft, at most ${draftLimits.notes} in all. The text is the member's own words, saved as given.`,
  level: 'write',
  schema: z.strictObject({ version, text: z.string().trim().min(1).max(draftLimits.noteChars) }),
  allow: () => true,
  maxCalls: 4,
  run: async ({ version: read, text }, ctx) =>
    outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, { notes: { add: text } }), 'note added'),
})

const removeNote = defineTool({
  key: 'remove_note',
  description: 'Remove one note of the draft, by its id from read_draft.',
  level: 'write',
  schema: z.strictObject({ version, note_id: z.uuid() }),
  allow: () => true,
  maxCalls: 4,
  run: async ({ version: read, note_id }, ctx) =>
    outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, { notes: { remove: note_id } }), 'note removed'),
})

// E11-REQ-62, 63. One image for one slide of the conversation's draft. The prompt holds only the author's own text (ADR-0036
// decision 5): the model writes it from the request and the draft, and the tool adds nothing of the member. The tool is not
// offered, and not callable, while no image model is configured.
const generateSlideImageTool = defineTool({
  key: 'generate_slide_image',
  description:
    "Make one picture for one slide and set it on that slide. Use it only when the author asks for an image. `slide_id` is the id from read_draft. `image_prompt` describes the picture in plain words, from what the author asked and what the draft says: no names of people and no facts the author did not give. `alt` says what the picture shows, for someone who cannot see it. It replaces the slide's image. Returns the new version.",
  level: 'write',
  schema: z.strictObject({
    version,
    slide_id: z.uuid(),
    image_prompt: z.string().trim().min(1).max(1000),
    alt: z.string().trim().min(1).max(200),
  }),
  allow: () => isImageModelConfigured(),
  maxCalls: 3,
  extraSteps: 1,
  run: async ({ version: read, slide_id, image_prompt, alt }, ctx) => {
    const lessonId = draftOf(ctx)
    // Before the model is called: the draft is the author's, is at the version the model read, and has the slide.
    const { slides, names } = await ctx.db(async (tx) => {
      const [[me], [lesson]] = await Promise.all([
        tx`select display_name, nickname from public.members where id = ${ctx.member.id}`,
        tx`select version from public.lessons where id = ${lessonId} and created_by = ${ctx.member.id} and status = 'draft' and not is_deleted`,
      ])
      if (!lesson) throw new ToolError('not_found', 'The draft is not available to you.')
      if (lesson.version !== read)
        throw new ToolError(
          'stale_version',
          'The draft changed since you read it. Call read_draft again, then repeat the change.',
        )
      const [deck] =
        await tx`select content from public.lesson_activities where lesson_id = ${lessonId} and kind = 'slides' order by position limit 1`
      const parsed = slidesContentSchema.safeParse(deck?.content)
      return {
        slides: parsed.success ? parsed.data.slides : [],
        names: [me?.display_name, me?.nickname].filter(
          (n): n is string => typeof n === 'string' && n.trim().length > 1,
        ),
      }
    })
    // The member's own name never goes to the image model (ADR-0036 decision 5), whoever put it in the prompt.
    const word = (name: string) =>
      new RegExp(`(?<![\\p{L}\\p{N}])${name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu')
    if (names.some((name) => word(name).test(image_prompt)))
      throw new ToolError(
        'prompt_has_name',
        'The image prompt names the author. Write it again from the topic only, with no names.',
      )
    if (!slides.some((s) => s.id === slide_id))
      throw new ToolError('slide_not_found', 'The draft has no slide with that id. Call read_draft.')

    // The run already checked that the member is active, so the service client stands in for the member client here.
    const service = createWorkerServiceClient()
    const made = await generateSlideImage({ member: service, service }, ctx.member.id, image_prompt, async (call) =>
      ctx.recordImageCall(call),
    )
    if (!made.success) {
      if (made.error === 'daily_limit')
        throw new ToolError(
          'daily_limit',
          'The author has reached the limit of 20 images today. Say so in one line, and say that images can be added again tomorrow.',
        )
      if (made.error === 'no_model')
        throw new ToolError(
          'no_image_model',
          'No image model is set up. Say that the author can upload an image instead.',
        )
      throw new ToolError(
        'image_failed',
        'The image could not be made. Tell the author plainly, and say that they can upload one.',
      )
    }
    const next = slides.map((s) => (s.id === slide_id ? { ...s, image: { file_id: made.data.fileId, alt } } : s))
    return {
      file_id: made.data.fileId,
      ...outcomeOf(await saveDraft(ctx.db, lessonId, read, { slides: next }), 'image'),
    }
  },
})

export const draftTools = [
  readDraft,
  setLessonBasics,
  setSlides,
  setSlide,
  setQuiz,
  setFlashcards,
  readNotes,
  addNote,
  removeNote,
  generateSlideImageTool,
]
