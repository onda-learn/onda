import { z } from 'zod'
import { slideSchema, slidesContentSchema } from '../lessons/lesson-content.ts'
import { saveDraft, type DraftParts, type SaveResult } from '../lessons/save-draft.ts'
import { defineTool, ToolError, type BodyContext } from './tool.ts'

// The tools of the author agent (E11-REQ-22 to 27). Each acts as the member, and the lesson comes from the conversation: the
// model names none. None shares, publishes, deletes or copies a lesson.

const draftOf = (ctx: BodyContext) => {
  if (!ctx.conversation.lessonId) throw new ToolError('no_lesson', 'This conversation is not about a draft.')
  return ctx.conversation.lessonId
}

// The model writes the text layouts. A slide may carry the `id` it was read with, to keep that slide and its picture. Slides with
// a picture come with the images story, so the model has no `image` layout and no `image` field.
// ponytail: an `image` slide that the model leaves out of set_slides is dropped.
const layouts: z.ZodObject<z.ZodRawShape>[] = slideSchema.options.filter((o) => o.shape.layout.value !== 'image')
const textLayouts = layouts.map((o) => o.omit({ image: true }).extend({ id: z.uuid().optional() }))
const modelSlide = z.discriminatedUnion('layout', textLayouts as [(typeof textLayouts)[number], ...(typeof textLayouts)[number][]])

const version = z.number().int().min(1).describe('The version from read_draft, or from the last tool that saved.')

const outcomeOf = (result: SaveResult, summary: string) => {
  if (result.success) return { version: result.data.version, saved: summary }
  if (result.error === 'conflict') throw new ToolError('stale_version', 'The draft changed since you read it. Call read_draft again, then repeat the change.')
  if (result.error === 'invalid') throw new ToolError('invalid_content', `Not saved. ${result.issues?.join('; ')}`)
  if (result.error === 'not_found') throw new ToolError('not_found', 'The draft is not available to you.')
  throw new Error('save failed')
}

const readDraft = defineTool({
  key: 'read_draft',
  description: 'Read the draft as it is now: its version, title, goal, slides (each with an id) and quiz questions with the correct choice and the explanations. Call it before each change.',
  level: 'read',
  schema: z.strictObject({}),
  allow: () => true,
  maxCalls: 10,
  maxResultChars: 16_000,
  run: async (_args, ctx) => {
    const lessonId = draftOf(ctx)
    return ctx.db(async (tx) => {
      // Only the member's own draft: a shared lesson of someone else is readable to them, and is not theirs to change.
      const [lesson] = await tx`select version, title, goal from public.lessons where id = ${lessonId} and created_by = ${ctx.member.id} and status = 'draft' and not is_deleted`
      if (!lesson) throw new ToolError('not_found', 'The draft is not available to you.')
      const [deck] = await tx`select content from public.lesson_activities where lesson_id = ${lessonId} and kind = 'slides' order by position limit 1`
      const questions = await tx`select q.id, q.content, k.key from public.quiz_questions q left join public.quiz_question_keys k on k.question_id = q.id where q.lesson_id = ${lessonId} order by q.position`
      const slides = slidesContentSchema.safeParse(deck?.content)
      return {
        version: lesson.version,
        title: lesson.title,
        goal: lesson.goal,
        slides: slides.success ? slides.data.slides.map(({ image, ...slide }) => (image ? { ...slide, has_image: true } : slide)) : [],
        questions: questions.map((q) => {
          const content = q.content as { prompt: string; choices: { id: string; text: string }[] }
          const key = q.key as { correct_choice_id: string; explanations: Record<string, string> } | null
          return { prompt: content.prompt, choices: content.choices.map((c) => ({ text: c.text, correct: c.id === key?.correct_choice_id, explanation: key?.explanations[c.id] ?? '' })) }
        }),
      }
    })
  },
})

const setLessonBasics = defineTool({
  key: 'set_lesson_basics',
  description: 'Set the title (at most 120 characters) and the goal (at most 500 characters) of the draft. Send only what changes.',
  level: 'write',
  schema: z.strictObject({ version, title: z.string().trim().min(1).max(120).optional(), goal: z.string().trim().min(1).max(500).optional() }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, title, goal }, ctx) => {
    if (title === undefined && goal === undefined) throw new ToolError('invalid_content', 'Send a title, a goal or both.')
    const parts: DraftParts = { basics: { ...(title === undefined ? {} : { title }), ...(goal === undefined ? {} : { goal }) } }
    return outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, parts), 'title and goal')
  },
})

const setSlides = defineTool({
  key: 'set_slides',
  description: 'Replace all the slides of the draft with this ordered list, 1 to 10 slides. Pass the id from read_draft to keep a slide you do not rewrite; a slide with no id is new.',
  level: 'write',
  schema: z.strictObject({ version, slides: z.array(modelSlide).min(1).max(10) }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, slides }, ctx) => outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, { slides }), `${slides.length} slides`),
})

const setQuiz = defineTool({
  key: 'set_quiz',
  description: 'Replace the whole quiz: 1 to 5 questions, each with 2 to 4 choices, an explanation for every choice, and `correct_index`, the 0-based place of the correct choice.',
  level: 'write',
  schema: z.strictObject({
    version,
    questions: z
      .array(z.strictObject({ prompt: z.string().trim().min(1).max(500), choices: z.array(z.strictObject({ text: z.string().trim().min(1).max(300), explanation: z.string().trim().min(1).max(600) })).min(2).max(4), correct_index: z.number().int().min(0).max(3) }))
      .min(1)
      .max(5),
  }),
  allow: () => true,
  maxCalls: 6,
  run: async ({ version: read, questions }, ctx) =>
    outcomeOf(await saveDraft(ctx.db, draftOf(ctx), read, { questions: questions.map(({ correct_index, ...q }) => ({ ...q, correctIndex: correct_index })) }), `${questions.length} questions`),
})

export const draftTools = [readDraft, setLessonBasics, setSlides, setQuiz]
