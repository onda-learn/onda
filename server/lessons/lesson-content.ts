import { z } from 'zod'

// One schema per kind (ADR-0016). Later stories reuse these at every write.

export const videoContentSchema = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('link'), url: z.string().min(1), provider: z.enum(['youtube', 'vimeo', 'mp4', 'hls']) }),
  z.strictObject({ source: z.literal('upload') }),
])

export const quizContentSchema = z.strictObject({})

const text = z.string().refine((s) => s.trim() !== '', 'must not be blank')

export const singleChoiceQuestionSchema = z
  .strictObject({
    prompt: text,
    choices: z.array(z.strictObject({ id: z.uuid(), text })),
  })
  .refine((q) => new Set(q.choices.map((c) => c.id)).size === q.choices.length, { message: 'choice ids must differ', path: ['choices'] })

export const singleChoiceKeySchema = z.strictObject({
  correct_choice_id: z.uuid(),
  explanations: z.record(z.string(), z.string()),
})

export type VideoContent = z.infer<typeof videoContentSchema>
export type SingleChoiceQuestion = z.infer<typeof singleChoiceQuestionSchema>
export type SingleChoiceKey = z.infer<typeof singleChoiceKeySchema>
