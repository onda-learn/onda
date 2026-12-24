import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database } from '@/server/supabase/database.types'

const noteContentSchema = z.object({ text: z.string() })

export type DraftFlashcard = { id: string; front: string; back: string }
// The author's own words, saved for Mây to work from. Learners never see them.
export type DraftNote = { id: string; text: string }

// What a lesson keeps beside its activities, read as the caller, so RLS decides who gets it.
export async function readLessonExtras(client: SupabaseClient<Database>, lessonId: string) {
  const [flashcards, notes] = await Promise.all([
    client.from('lesson_flashcards').select('id, front, back').eq('lesson_id', lessonId).order('position'),
    client
      .from('lesson_sources')
      .select('id, content')
      .eq('lesson_id', lessonId)
      .eq('kind', 'note')
      .order('created_at')
      .order('id'),
  ])
  const error = flashcards.error ?? notes.error
  if (error) return { error, data: null }
  return {
    error: null,
    data: {
      flashcards: flashcards.data! satisfies DraftFlashcard[],
      notes: notes.data!.flatMap((n): DraftNote[] => {
        const content = noteContentSchema.safeParse(n.content)
        return content.success ? [{ id: n.id, text: content.data.text }] : []
      }),
    },
  }
}
