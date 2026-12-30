import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database } from '@/server/supabase/database.types'

const noteContentSchema = z.object({ text: z.string() })
const referenceContentSchema = z.object({ title: z.string(), text: z.string() })

export type DraftFlashcard = { id: string; front: string; back: string }
// The author's own words, saved for Mây to work from. Learners never see them.
export type DraftNote = { id: string; text: string }
// Background for Mây, read by whoever can open the lesson.
export type DraftReference = { id: string; title: string; text: string }

// What a lesson keeps beside its activities, read as the caller, so RLS decides who gets it.
export async function readLessonExtras(client: SupabaseClient<Database>, lessonId: string) {
  const sources = (kind: 'note' | 'reference') =>
    client
      .from('lesson_sources')
      .select('id, content')
      .eq('lesson_id', lessonId)
      .eq('kind', kind)
      // Only a reference holds a position.
      .order('content->position')
      .order('created_at')
      .order('id')
  const [flashcards, notes, references] = await Promise.all([
    client.from('lesson_flashcards').select('id, front, back').eq('lesson_id', lessonId).order('position'),
    sources('note'),
    sources('reference'),
  ])
  const error = flashcards.error ?? notes.error ?? references.error
  if (error) return { error, data: null }
  return {
    error: null,
    data: {
      flashcards: flashcards.data! satisfies DraftFlashcard[],
      notes: notes.data!.flatMap((n): DraftNote[] => {
        const content = noteContentSchema.safeParse(n.content)
        return content.success ? [{ id: n.id, text: content.data.text }] : []
      }),
      references: references.data!.flatMap((r): DraftReference[] => {
        const content = referenceContentSchema.safeParse(r.content)
        return content.success ? [{ id: r.id, ...content.data }] : []
      }),
    },
  }
}
