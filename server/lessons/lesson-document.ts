import { z } from 'zod'
import { issuesOf } from '@/server/api/read-body'
import type { Issue } from '@/server/result'
import {
  quizContentSchema,
  singleChoiceKeySchema,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  videoContentSchema,
} from './lesson-content.ts'
import { parseTranscript, type Passage } from './parse-transcript.ts'
import { basicsSchema, draftLimits, flashcardsSchema, labelSchema, notesSchema, questionSchema } from './save-draft.ts'
import { slideImageIds } from './slide-image-refs.ts'
import type { PublicationRule } from './validate-lesson-for-publication.ts'
import { classifyVideoUrl, type VideoUrlRejection } from './video-url.ts'

// A save of a whole draft. An absent field keeps its value, null clears it, and a list replaces the whole list. An item
// with the id that Onda returned stays that item.

const choiceShape = questionSchema.shape.choices.element.shape
const languageSchema = basicsSchema.shape.contentLanguage.unwrap()
// Both are stored as JSON with this cap, set by the database.
const TRANSCRIPT_BYTES = 256 * 1024
const SLIDES_BYTES = 16 * 1024
const QUESTION_BYTES = 32 * 1024

// Bound what is parsed. No list that fits the stored cap holds this many passages.
// `refine`, not `max`, for the list: the union would answer a failed `max` with "Invalid input".
const transcriptSchema = z.union([
  z.string().max(1_000_000, 'The text is longer than 1,000,000 characters'),
  z
    .array(z.strictObject({ start: z.number().min(0), text: z.string().trim().min(1) }))
    .refine((list) => list.length <= 20_000, 'The list holds more than 20,000 passages'),
])
const part = {
  id: z.uuid().optional(),
  title: labelSchema.shape.title,
  description: labelSchema.shape.description,
  optional: labelSchema.shape.optional,
}

const activitySchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...part,
    kind: z.literal('video'),
    source: z
      .union([z.strictObject({ link: z.string() }), z.strictObject({ file: z.uuid() })])
      .nullable()
      .optional(),
    transcript: transcriptSchema.nullable().optional(),
    captions: z.array(z.strictObject({ language: languageSchema, text: transcriptSchema })).optional(),
  }),
  z.strictObject({
    ...part,
    kind: z.literal('slides'),
    // The layout's own fields are checked by the slide schema, after the ids and the picture are settled.
    slides: z
      .array(
        z.looseObject({
          id: z.uuid().optional(),
          image: z.strictObject({ fileId: z.uuid(), alt: z.string() }).nullable().optional(),
        }),
      )
      .optional(),
  }),
  z.strictObject({
    ...part,
    kind: z.literal('quiz'),
    questionsShown: quizContentSchema.shape.questions_shown,
    questions: z
      .array(
        z.strictObject({
          id: z.uuid().optional(),
          prompt: questionSchema.shape.prompt,
          // Too few choices, a blank explanation and a wrong number of correct ones are refused by their rule's name.
          choices: z
            .array(
              z.strictObject({
                id: z.uuid().optional(),
                text: choiceShape.text,
                explanation: z.string().trim().max(choiceShape.explanation.maxLength!).default(''),
                correct: z.boolean().default(false),
              }),
            )
            .max(4),
        }),
      )
      .optional(),
  }),
])

export const saveLessonSchema = z.strictObject({
  version: z.number().int().min(1),
  title: basicsSchema.shape.title.nullable(),
  goal: basicsSchema.shape.goal.nullable(),
  language: basicsSchema.shape.contentLanguage,
  activities: z.array(activitySchema).optional(),
  flashcards: flashcardsSchema.optional(),
  notes: z
    .array(z.strictObject({ id: z.uuid().optional(), text: notesSchema.shape.add.unwrap() }))
    .max(draftLimits.notes)
    .optional(),
  references: z
    .array(
      z.strictObject({
        id: z.uuid().optional(),
        title: z.string().trim().min(1).max(draftLimits.referenceTitle),
        text: z.string().trim().min(1).max(draftLimits.referenceChars),
      }),
    )
    .max(draftLimits.references)
    .optional(),
})
export type LessonSave = z.input<typeof saveLessonSchema>
type ParsedSave = z.output<typeof saveLessonSchema>

// What the draft holds now, as its rows.
export type CurrentLesson = {
  content_language: string
  activities: {
    id: string
    kind: string
    title: string | null
    description: string | null
    is_optional: boolean
    content: unknown
    file_id: string | null
    transcript: unknown
    captions: { language: string; passages: unknown }[]
    questions: { id: string; content: unknown }[]
  }[]
  notes: { id: string }[]
  references: { id: string }[]
}

// `images` and `videos`: the files that the save adds to the lesson, so the caller can check who sent them.
type AddedFile = { id: string; field: string }
export type PreparedSave =
  | { ok: true; document: Record<string, unknown>; images: AddedFile[]; videos: AddedFile[] }
  | { ok: false; issues: Issue[] }

// `activities[0].questions[1]` as the field path of an issue.
export const toFieldPath = (at: string) => at.replace(/\[(\d+)\]/g, '.$1')

const videoRefusals: Record<VideoUrlRejection, string> = {
  not_a_url: 'This is not a link',
  embed_code: 'Send the link of the video, not embed code',
  not_https: 'The link must start with https',
  live: 'A live broadcast cannot be a Video',
  unsupported_host: 'Use a YouTube or Vimeo video link, or a link to an mp4 or m3u8 file',
}
const ruleMessages: Partial<Record<PublicationRule, string>> = {
  question_two_choices: 'A question needs at least two choices',
  question_one_correct: 'A question needs exactly one correct choice',
  question_choice_explanations: 'Every choice needs an explanation',
}

// The database measures its own text of the JSON, which has a space after each colon and comma.
const spaces = (value: unknown): number => {
  if (typeof value !== 'object' || value === null) return 0
  const inside = Object.values(value)
  const own = Array.isArray(value) ? inside.length - 1 : 2 * inside.length - 1
  return inside.reduce((sum: number, item) => sum + spaces(item), Math.max(own, 0))
}
const size = (value: unknown) => Buffer.byteLength(JSON.stringify(value)) + spaces(value)

export function prepareDocument(save: ParsedSave, current: CurrentLesson): PreparedSave {
  const issues: Issue[] = []
  const images: AddedFile[] = []
  const videos: AddedFile[] = []
  const refuse = (field: string, message: string, rule?: PublicationRule) =>
    void issues.push(rule ? { field, message, rule } : { field, message })

  // An id must be one that this place of the lesson holds, and be named once.
  const claim = (field: string, id: string | undefined, held: Iterable<string>, used: Set<string>) => {
    if (id === undefined) return crypto.randomUUID()
    if (![...held].includes(id)) refuse(field, 'Unknown id. Leave the id out for a new item.')
    else if (used.has(id)) refuse(field, 'Each id may be used once')
    used.add(id)
    return id
  }

  const passagesOf = (field: string, input: string | Passage[]): Passage[] => {
    let passages: Passage[] = []
    if (typeof input === 'string') {
      const parsed = parseTranscript(input)
      if (parsed.ok) passages = parsed.passages
      else
        refuse(
          field,
          parsed.reason === 'no_time_marks'
            ? 'The text has no time marks. Send WebVTT, SRT, or a transcript with times.'
            : 'The file has time marks and no text',
        )
    } else {
      passages = input
      if (input.some((p, i) => i > 0 && p.start <= input[i - 1]!.start))
        refuse(field, 'The passages must be in time order, each with its own start')
    }
    if (size(passages) > TRANSCRIPT_BYTES) refuse(field, 'The text is larger than 256 KiB')
    return passages
  }

  const language = save.language ?? current.content_language
  const notLessonLanguage = (field: string, tracks: { language: string }[]) => {
    const seen = new Set<string>()
    for (const [j, track] of tracks.entries()) {
      const tag = track.language.toLowerCase()
      const at = `${field}.${j}.language`
      if (tag === language.toLowerCase())
        refuse(at, "Captions in the lesson's language are the transcript. Send it as the transcript.")
      else if (seen.has(tag)) refuse(at, 'A Video has each language at most once')
      seen.add(tag)
    }
  }

  const heldImages = new Set(current.activities.flatMap((a) => slideImageIds(a.content)))
  const heldVideos = new Set(current.activities.flatMap((a) => (a.kind === 'video' && a.file_id ? [a.file_id] : [])))
  const heldSlides = current.activities.flatMap((a) => slidesContentSchema.safeParse(a.content).data?.slides ?? [])
  const used = new Set<string>()

  const activities = save.activities?.map((input, i) => {
    const field = `activities.${i}`
    const id = claim(
      `${field}.id`,
      input.id,
      current.activities.filter((a) => a.kind === input.kind).map((a) => a.id),
      used,
    )
    const held = current.activities.find((a) => a.id === input.id && a.kind === input.kind)
    // The draft form and Mây edit one of each. One that the draft holds stays, so an older lesson can be saved.
    if (input.kind !== 'video' && !input.id && save.activities!.filter((a) => a.kind === input.kind).length > 1)
      refuse(
        `${field}.kind`,
        'A lesson takes one Slides and one Quiz. Put the slides or the questions in the one that it has.',
      )
    const row = {
      id,
      kind: input.kind,
      title: input.title === undefined ? (held?.title ?? null) : input.title,
      description: input.description === undefined ? (held?.description ?? null) : input.description,
      is_optional: input.optional ?? held?.is_optional ?? false,
      file_id: null as string | null,
      content: (held?.content ?? {}) as unknown,
      transcript: (held?.transcript ?? null) as unknown,
    }

    if (input.kind === 'video') {
      row.file_id = held?.file_id ?? null
      if (input.source === undefined) {
        if (!held) row.content = { source: 'upload' }
      } else if (input.source === null) {
        row.content = { source: 'upload' }
        row.file_id = null
      } else if ('link' in input.source) {
        const url = input.source.link.trim()
        const link = classifyVideoUrl(url)
        if (!link.ok) refuse(`${field}.source.link`, videoRefusals[link.reason])
        else row.content = videoContentSchema.parse({ source: 'link', url, provider: link.provider })
        row.file_id = null
      } else {
        if (!heldVideos.has(input.source.file)) videos.push({ id: input.source.file, field: `${field}.source.file` })
        row.content = { source: 'upload' }
        row.file_id = input.source.file
      }
      if (input.transcript !== undefined) {
        const passages = input.transcript === null ? [] : passagesOf(`${field}.transcript`, input.transcript)
        row.transcript = passages.length > 0 ? passages : null
      }
      if (!input.captions) {
        if (save.language && held) notLessonLanguage('language', held.captions)
        return row
      }
      notLessonLanguage(`${field}.captions`, input.captions)
      const captions = input.captions.map((track, j) => {
        const passages = passagesOf(`${field}.captions.${j}.text`, track.text)
        if (typeof track.text !== 'string' && passages.length === 0)
          refuse(`${field}.captions.${j}.text`, 'A caption track needs text')
        return { language: track.language, passages }
      })
      return { ...row, captions }
    }

    if (input.kind === 'slides') {
      if (!input.slides) {
        if (!held) refuse(`${field}.slides`, 'A Slides activity needs slides')
        return row
      }
      const slides = input.slides.map(({ image, id: slideId, ...rest }, j) => {
        const next = claim(
          `${field}.slides.${j}.id`,
          slideId,
          heldSlides.map((s) => s.id),
          used,
        )
        const kept = heldSlides.find((s) => s.id === slideId)?.image
        if (image && !heldImages.has(image.fileId))
          images.push({ id: image.fileId, field: `${field}.slides.${j}.image.fileId` })
        return {
          ...rest,
          id: next,
          ...(image === null
            ? {}
            : image
              ? { image: { file_id: image.fileId, alt: image.alt } }
              : kept
                ? { image: kept }
                : {}),
        }
      })
      const content = slidesContentSchema.safeParse({ slides })
      if (!content.success)
        for (const issue of issuesOf(content.error))
          refuse(`${field}.${issue.field}`.replace('image.file_id', 'image.fileId'), issue.message)
      else if (size(content.data) > SLIDES_BYTES) refuse(`${field}.slides`, 'The slides are larger than 16 KiB')
      return { ...row, content: content.data ?? {} }
    }

    if (input.questionsShown !== undefined)
      row.content = { ...(row.content as object), questions_shown: input.questionsShown }
    if (!input.questions) return row
    const questions = input.questions.map((question, j) => {
      const at = `${field}.questions.${j}`
      const stored = held?.questions.find((q) => q.id === question.id)
      const questionId = claim(`${at}.id`, question.id, held?.questions.map((q) => q.id) ?? [], used)
      const storedChoices = singleChoiceQuestionSchema.safeParse(stored?.content).data?.choices.map((c) => c.id) ?? []
      const usedChoices = new Set<string>()
      const choices = question.choices.map((c, k) => ({
        ...c,
        id: claim(`${at}.choices.${k}.id`, c.id, storedChoices, usedChoices),
      }))
      const correct = choices.filter((c) => c.correct)
      const broken: PublicationRule[] = [
        ...(choices.length < 2 ? ['question_two_choices' as const] : []),
        ...(correct.length !== 1 ? ['question_one_correct' as const] : []),
        ...(choices.some((c) => !c.explanation) ? ['question_choice_explanations' as const] : []),
      ]
      for (const rule of broken) refuse(at, ruleMessages[rule]!, rule)
      const content = { prompt: question.prompt, choices: choices.map(({ id, text }) => ({ id, text })) }
      const key = singleChoiceKeySchema.parse({
        correct_choice_id: correct[0]?.id ?? crypto.randomUUID(),
        explanations: Object.fromEntries(choices.map((c) => [c.id, c.explanation])),
      })
      if (size(content) > QUESTION_BYTES || size(key) > QUESTION_BYTES) refuse(at, 'The question is larger than 32 KiB')
      return { id: questionId, content, key }
    })
    return { ...row, questions }
  })

  // Videos that the save leaves alone keep their tracks, so a new lesson language must not be one of theirs.
  if (save.language && !save.activities) for (const a of current.activities) notLessonLanguage('language', a.captions)

  const notes = save.notes?.map((note, i) => ({
    id: claim(
      `notes.${i}.id`,
      note.id,
      current.notes.map((n) => n.id),
      used,
    ),
    text: note.text,
  }))

  const references = save.references?.map((reference, i) => ({
    ...reference,
    id: claim(
      `references.${i}.id`,
      reference.id,
      current.references.map((r) => r.id),
      used,
    ),
  }))

  if (issues.length > 0) return { ok: false, issues }
  return {
    ok: true,
    images,
    videos,
    document: {
      ...(save.title === undefined ? {} : { title: save.title }),
      ...(save.goal === undefined ? {} : { goal: save.goal }),
      ...(save.language === undefined ? {} : { content_language: save.language }),
      ...(activities ? { activities } : {}),
      ...(save.flashcards ? { flashcards: save.flashcards.map((card) => ({ id: crypto.randomUUID(), ...card })) } : {}),
      ...(notes ? { notes } : {}),
      ...(references ? { references } : {}),
    },
  }
}
