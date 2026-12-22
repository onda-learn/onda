import type { SupabaseClient } from '@supabase/supabase-js'
import type { LoadedConversation } from '@/features/companion/conversation'
import { getLessonConversation } from '@/features/companion/services/lesson-conversation'
import type { LessonView } from '@/features/learning/services/lesson-reads'
import { isModelConfigured } from '@/server/agents/gateway'
import type { Database } from '@/server/supabase/database.types'

export type MayInput = { lessonId: string; lessonTitle: string; conversation: LoadedConversation; questionLabels: Record<string, string> }

// What a lesson screen needs to show Mây, or null where it shows nothing: no model is configured, or the conversation
// cannot be read. A lesson then works as before.
export async function mayForLesson(client: SupabaseClient<Database>, memberId: string, lesson: Pick<LessonView, 'id' | 'title' | 'activities'>): Promise<MayInput | null> {
  if (!isModelConfigured()) return null
  const read = await getLessonConversation(client, memberId, lesson.id)
  if (!read.success) return null
  const questionLabels = Object.fromEntries(lesson.activities.flatMap((a) => a.questions.map((q, i) => [q.id, `${i + 1}/${a.questions.length}`])))
  return { lessonId: lesson.id, lessonTitle: lesson.title, conversation: read.data, questionLabels }
}
