import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import {
  readLessonExtras,
  type DraftFlashcard,
  type DraftNote,
  type DraftReference,
} from '@/features/lessons/services/lesson-extras'
import { fail, ok, type Result } from '@/server/result'
import {
  questionsShown,
  singleChoiceKeySchema,
  singleChoiceQuestionSchema,
  slidesContentSchema,
  type Slide,
} from '@/server/lessons/lesson-content'
import { validateLessonForPublication, type PublicationRule } from '@/server/lessons/validate-lesson-for-publication'
import type { ImageFileFact } from '@/server/lessons/slide-image-refs'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The draft as its author reads it: what a learner would see, and the answer key, which the author may read.
export type DraftQuestion = {
  id: string
  prompt: string
  choices: { id: string; text: string; correct: boolean; explanation: string }[]
}
// The title and the description of one activity ('' when it has none), and whether a learner may skip it.
export type DraftLabel = { title: string; description: string; optional: boolean }
// `labels`: null for a kind the draft has no activity of yet. `unmet`: the rules that stop the lesson from being shared, as the saved draft stands (E11-REQ-35). `imageUrls`: a signed link for each slide that has a picture, by slide id.
export type DraftView = {
  id: string
  version: number
  // The lesson that this draft updates.
  updates: string | null
  title: string
  goal: string
  slides: Slide[]
  questions: DraftQuestion[]
  // How many questions one visit of the Quiz asks. 1 when there is no quiz.
  questionsShown: number
  labels: { slides: DraftLabel | null; quiz: DraftLabel | null }
  flashcards: DraftFlashcard[]
  notes: DraftNote[]
  references: DraftReference[]
  unmet: PublicationRule[]
  imageUrls: Record<string, string>
}

// How the view reads images. Production signs and reads files with the service client (`draft-image-reads.ts`); a test gives its own.
export type ImageReads = {
  facts: (contents: unknown[]) => Promise<Result<ImageFileFact[]>>
  urls: (client: Client, memberId: string, lessonId: string, slides: Slide[]) => Promise<Record<string, string>>
}

function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`draft-view ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

// Only the member's own lesson that is still a draft. RLS hides another member's draft; the filters hide a shared one.
export async function getDraftView(
  client: Client,
  memberId: string,
  lessonId: string,
  images: ImageReads,
): Promise<Result<DraftView>> {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  const lesson = await client
    .from('lessons')
    .select('id, title, goal, version, updates_lesson_id')
    .eq('id', lessonId)
    .eq('created_by', memberId)
    .eq('status', 'draft')
    .eq('is_deleted', false)
    .maybeSingle()
  if (lesson.error) return unavailable('lesson', lesson.error)
  if (!lesson.data) return fail('not_found')
  const [activities, questions, keys, extras] = await Promise.all([
    client
      .from('lesson_activities')
      .select('id, kind, title, description, is_optional, content, file_id')
      .eq('lesson_id', lessonId)
      .order('position'),
    client.from('quiz_questions').select('id, activity_id, content').eq('lesson_id', lessonId).order('position'),
    client.from('quiz_question_keys').select('question_id, key').eq('lesson_id', lessonId),
    readLessonExtras(client, lessonId),
  ])
  for (const r of [activities, questions, keys]) if (r.error) return unavailable('parts', r.error)
  if (extras.error) return unavailable('parts', extras.error)
  // A save writes to the first quiz only, so no other quiz is read into the draft's questions.
  const quiz = activities.data!.find((a) => a.kind === 'quiz')
  const deck = slidesContentSchema.safeParse(activities.data!.find((a) => a.kind === 'slides')?.content)
  const keyOf = new Map(keys.data!.map((k) => [k.question_id, singleChoiceKeySchema.safeParse(k.key)]))
  const labelOf = (kind: string) => {
    const a = activities.data!.find((x) => x.kind === kind)
    return a ? { title: a.title ?? '', description: a.description ?? '', optional: a.is_optional } : null
  }
  const slides = deck.success ? deck.data.slides : []
  // The same rules as sharing, over what is saved. A lesson that names an image is checked against the file's facts.
  const imageFiles = await images.facts(activities.data!.filter((a) => a.kind === 'slides').map((a) => a.content))
  if (!imageFiles.success) return imageFiles
  const unmet = validateLessonForPublication({
    title: lesson.data.title,
    goal: lesson.data.goal,
    imageFiles: imageFiles.data,
    activities: activities.data!.map((a) => ({
      kind: a.kind as 'video' | 'slides' | 'quiz',
      content: a.content,
      file_id: a.file_id,
      isOptional: a.is_optional,
      questions: questions
        .data!.filter((q) => q.activity_id === a.id)
        .map((q) => ({ content: q.content, key: keys.data!.find((k) => k.question_id === q.id)?.key ?? null })),
    })),
  })
  return ok({
    id: lesson.data.id,
    version: lesson.data.version,
    updates: lesson.data.updates_lesson_id,
    title: lesson.data.title ?? '',
    goal: lesson.data.goal ?? '',
    slides,
    labels: { slides: labelOf('slides'), quiz: labelOf('quiz') },
    questionsShown: questionsShown(quiz?.content),
    ...extras.data,
    unmet: [...new Set(unmet.map((u) => u.rule))],
    imageUrls: await images.urls(client, memberId, lessonId, slides),
    questions: questions.data!.flatMap((q) => {
      if (q.activity_id !== quiz?.id) return []
      const content = singleChoiceQuestionSchema.safeParse(q.content)
      if (!content.success) return []
      const key = keyOf.get(q.id)
      const k = key?.success ? key.data : null
      return [
        {
          id: q.id,
          prompt: content.data.prompt,
          choices: content.data.choices.map((c) => ({
            id: c.id,
            text: c.text,
            correct: c.id === k?.correct_choice_id,
            explanation: k?.explanations[c.id] ?? '',
          })),
        },
      ]
    }),
  })
}
