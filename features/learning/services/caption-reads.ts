import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Captions, CaptionTrack } from '@/features/learning/captions'
import type { Database } from '@/server/supabase/database.types'

const passagesSchema = z.array(z.object({ start: z.number(), text: z.string() })).min(1)

const toTrack = (language: string, stored: unknown): CaptionTrack[] => {
  const passages = passagesSchema.safeParse(stored)
  return passages.success ? [{ language, passages: passages.data }] : []
}

// The caption tracks of one Video: its transcript, in the lesson's language, then the added languages (ADR-0038).
// The member client reads them, so RLS allows them exactly where it allows the lesson.
// A failed read gives no captions and never stops the video.
export async function getCaptions(client: SupabaseClient<Database>, activityId: string): Promise<Captions> {
  const { data, error } = await client
    .from('lesson_activities')
    .select('transcript, lessons(content_language), lesson_captions(language, passages)')
    .eq('id', activityId)
    .order('language', { referencedTable: 'lesson_captions' })
    .maybeSingle()
  if (error) console.error(`caption-reads getCaptions: ${error.code}: ${error.message}`)
  if (!data?.lessons) return { lessonLanguage: '', tracks: [] }
  const lessonLanguage = data.lessons.content_language
  return {
    lessonLanguage,
    tracks: [
      ...toTrack(lessonLanguage, data.transcript),
      ...data.lesson_captions.flatMap((c) => toTrack(c.language, c.passages)),
    ],
  }
}
