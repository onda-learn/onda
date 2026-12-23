import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { fail, ok, type Result } from '@/server/result'
import { singleChoiceKeySchema, singleChoiceQuestionSchema, slidesContentSchema, type Slide } from '@/server/lessons/lesson-content'
import type { Database } from '@/server/supabase/database.types'

type Client = SupabaseClient<Database>

// The draft as its author reads it: what a learner would see, and the answer key, which the author may read.
export type DraftQuestion = { id: string; prompt: string; choices: { id: string; text: string; correct: boolean; explanation: string }[] }
export type DraftView = { id: string; version: number; title: string; goal: string; slides: Slide[]; questions: DraftQuestion[] }

function unavailable(where: string, error: { code?: string; message: string }): Result<never> {
  console.error(`draft-view ${where}: ${error.code ?? 'error'}: ${error.message}`)
  return fail('unavailable')
}

// Only the member's own lesson that is still a draft. RLS hides another member's draft; the filters hide a shared one.
export async function getDraftView(client: Client, memberId: string, lessonId: string): Promise<Result<DraftView>> {
  if (!z.uuid().safeParse(lessonId).success) return fail('not_found')
  const lesson = await client.from('lessons').select('id, title, goal, version').eq('id', lessonId).eq('created_by', memberId).eq('status', 'draft').eq('is_deleted', false).maybeSingle()
  if (lesson.error) return unavailable('lesson', lesson.error)
  if (!lesson.data) return fail('not_found')
  const [decks, questions, keys] = await Promise.all([
    client.from('lesson_activities').select('content').eq('lesson_id', lessonId).eq('kind', 'slides').order('position').limit(1),
    client.from('quiz_questions').select('id, content').eq('lesson_id', lessonId).order('position'),
    client.from('quiz_question_keys').select('question_id, key').eq('lesson_id', lessonId),
  ])
  for (const r of [decks, questions, keys]) if (r.error) return unavailable('parts', r.error)
  const deck = slidesContentSchema.safeParse(decks.data![0]?.content)
  const keyOf = new Map(keys.data!.map((k) => [k.question_id, singleChoiceKeySchema.safeParse(k.key)]))
  return ok({
    id: lesson.data.id,
    version: lesson.data.version,
    title: lesson.data.title ?? '',
    goal: lesson.data.goal ?? '',
    slides: deck.success ? deck.data.slides : [],
    questions: questions.data!.flatMap((q) => {
      const content = singleChoiceQuestionSchema.safeParse(q.content)
      if (!content.success) return []
      const key = keyOf.get(q.id)
      const k = key?.success ? key.data : null
      return [{ id: q.id, prompt: content.data.prompt, choices: content.data.choices.map((c) => ({ id: c.id, text: c.text, correct: c.id === k?.correct_choice_id, explanation: k?.explanations[c.id] ?? '' })) }]
    }),
  })
}
