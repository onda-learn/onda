import { z } from 'zod'

// One schema per kind (ADR-0016). Later stories reuse these at every write.

export const videoContentSchema = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('link'), url: z.string(), provider: z.enum(['youtube', 'vimeo', 'mp4', 'hls']) }),
  z.strictObject({ source: z.literal('upload') }),
])

// How many questions of a Quiz one visit asks, drawn at random. A Quiz that names no number asks one.
export const MAX_QUESTIONS_SHOWN = 20
export const quizContentSchema = z.strictObject({
  questions_shown: z.number().int().min(1).max(MAX_QUESTIONS_SHOWN).optional(),
})
export const questionsShown = (content: unknown): number =>
  quizContentSchema.safeParse(content).data?.questions_shown ?? 1

// Slides (docs/data-models/public/lesson-activities.md). Every value is plain text: nothing here is read as HTML or Markdown.
const plain = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => s.trim() !== '', 'must not be blank')
const list = (min: number, max: number) => z.array(plain(140)).min(min).max(max)
const image = z.strictObject({ file_id: z.uuid(), alt: plain(200) })
const slide = { id: z.uuid(), image: image.optional() }

export const slideSchema = z.discriminatedUnion('layout', [
  z.strictObject({ ...slide, layout: z.literal('title'), title: plain(80), subtitle: plain(160).optional() }),
  z.strictObject({ ...slide, layout: z.literal('points'), title: plain(80), points: list(1, 5) }),
  z.strictObject({
    ...slide,
    layout: z.literal('image'),
    title: plain(80).optional(),
    caption: plain(140).optional(),
    image,
  }),
  z.strictObject({ ...slide, layout: z.literal('quote'), quote: plain(280), attribution: plain(80).optional() }),
  z.strictObject({
    ...slide,
    layout: z.literal('comparison'),
    title: plain(80).optional(),
    left: z.strictObject({ label: plain(40), points: list(1, 4) }),
    right: z.strictObject({ label: plain(40), points: list(1, 4) }),
  }),
  z.strictObject({ ...slide, layout: z.literal('steps'), title: plain(80), steps: list(2, 5) }),
])

export const slidesContentSchema = z
  .strictObject({ slides: z.array(slideSchema).min(1).max(10) })
  .refine((c) => new Set(c.slides.map((s) => s.id)).size === c.slides.length, {
    message: 'slide ids must differ',
    path: ['slides'],
  })

// What an activity is called and what it holds, for a learner who looks for a part. Both are optional.
export const activityLabelLimits = { title: 80, description: 200 } as const

const text = z.string().refine((s) => s.trim() !== '', 'must not be blank')

export const singleChoiceQuestionSchema = z
  .strictObject({
    prompt: text,
    choices: z.array(z.strictObject({ id: z.uuid(), text })),
  })
  .refine((q) => new Set(q.choices.map((c) => c.id)).size === q.choices.length, {
    message: 'choice ids must differ',
    path: ['choices'],
  })

export const singleChoiceKeySchema = z.strictObject({
  correct_choice_id: z.uuid(),
  explanations: z.record(z.string(), z.string()),
})

export type VideoContent = z.infer<typeof videoContentSchema>
export type Slide = z.infer<typeof slideSchema>
export type SingleChoiceQuestion = z.infer<typeof singleChoiceQuestionSchema>
export type SingleChoiceKey = z.infer<typeof singleChoiceKeySchema>
