import type { SupabaseClient } from '@supabase/supabase-js'
import type { LoadedConversation } from '@/features/companion/conversation'
import { declinedTexts, type DeclinedTexts } from '@/features/companion/services/declined-texts'
import { getLessonConversation } from '@/features/companion/services/lesson-conversation'
import type { LessonQuestion, LessonView } from '@/features/learning/services/lesson-reads'
import { isModelConfigured } from '@/server/agents/gateway'
import { organizationTimeZone } from '@/server/settings/time-zone'
import type { Database } from '@/server/supabase/database.types'

// `transcribed`: the Videos Mây can read. The conversation needs only which ones, so no transcript text is sent with it.
export type MayInput = {
  lessonId: string
  lessonTitle: string
  conversation: LoadedConversation
  questionLabels: Record<string, string>
  transcribed: string[]
  declined: DeclinedTexts
  timeZone: string
}

// What a lesson screen needs to show Mây, or null where it shows nothing: no model is configured, or the conversation
// cannot be read. A lesson then works as before.
export async function mayForLesson(
  client: SupabaseClient<Database>,
  memberId: string,
  lesson: Pick<LessonView, 'id' | 'title'>,
  // The questions of the current draw, in the order on screen. Any other question has no number to show.
  drawn: Pick<LessonQuestion, 'id'>[] = [],
): Promise<MayInput | null> {
  if (!isModelConfigured()) return null
  const read = await getLessonConversation(client, memberId, lesson.id)
  if (!read.success) return null
  // A Video with no passage, or an empty list, is not here: Mây offers nothing on it.
  const withText = await client
    .from('lesson_activities')
    .select('id')
    .eq('lesson_id', lesson.id)
    .eq('kind', 'video')
    .neq('transcript', '[]')
  if (withText.error) return null
  const questionLabels = Object.fromEntries(drawn.map((q, i) => [q.id, `${i + 1}/${drawn.length}`]))
  return {
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    conversation: read.data,
    questionLabels,
    transcribed: withText.data.map((a) => a.id),
    declined: declinedTexts(),
    timeZone: organizationTimeZone(),
  }
}
