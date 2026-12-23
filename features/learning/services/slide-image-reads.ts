import type { SupabaseClient } from '@supabase/supabase-js'
import type { Slide } from '@/server/lessons/lesson-content'
import { imageUrlsOfLesson } from '@/server/privileged/slide-images-server'
import type { Database } from '@/server/supabase/database.types'

// A short-lived signed URL for each slide id that has a picture (E11-REQ-60). The server signs only for a member who may
// read the lesson. A lesson never fails for a picture: a slide whose URL is missing shows no image.
export async function imageUrlsBySlide(
  client: SupabaseClient<Database>,
  memberId: string,
  lessonId: string,
  slides: Slide[],
): Promise<Record<string, string>> {
  if (!slides.some((s) => s.image)) return {}
  const signed = await imageUrlsOfLesson(client, memberId, lessonId)
  if (!signed.success) return {}
  return Object.fromEntries(
    slides.flatMap((s) => (s.image && signed.data[s.image.file_id] ? [[s.id, signed.data[s.image.file_id]!]] : [])),
  )
}
