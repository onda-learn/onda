import type { SupabaseClient } from '@supabase/supabase-js'
import { slidesContentSchema } from '@/server/lessons/lesson-content'
import { prepareDraft, type DraftParts, type SaveResult } from '@/server/lessons/save-draft'
import type { Result } from '@/server/result'
import { sqlstates } from '@/server/sqlstates'
import type { Database } from '@/server/supabase/database.types'

// The author's own save from the draft screen (E11-REQ-32). The same checks and the same database function as Mây's tools: the
// member client carries RLS, so only the author's draft is saved. `version` is the one the form read.
export async function saveMemberDraft(
  client: SupabaseClient<Database>,
  lessonId: string,
  version: number,
  parts: DraftParts,
  checkImages: (content: unknown) => Promise<Result<null>>,
): Promise<SaveResult> {
  let current: ReturnType<typeof slidesContentSchema.parse>['slides'] = []
  if (parts.slides) {
    const deck = await client
      .from('lesson_activities')
      .select('content')
      .eq('lesson_id', lessonId)
      .eq('kind', 'slides')
      .order('position')
      .limit(1)
    if (deck.error) return unavailable(deck.error)
    const parsed = slidesContentSchema.safeParse(deck.data[0]?.content)
    if (parsed.success) current = parsed.data.slides
  }
  const prepared = prepareDraft(parts, current)
  if (!prepared.ok) return { success: false, error: 'invalid', issues: prepared.issues }
  const { args } = prepared
  // E11-REQ-66: a slide names only a verified image file of its own purpose.
  if (args.slides && !(await checkImages(args.slides)).success)
    return { success: false, error: 'invalid', issues: ['slides: an image is not available'] }
  const saved = await client.rpc('save_lesson_draft', {
    p_lesson_id: lessonId,
    p_version: version,
    p_basics: args.basics ?? null,
    p_slides: args.slides ?? null,
    p_questions: args.questions ?? null,
    p_labels: args.labels ?? null,
  } as never)
  if (saved.error) {
    if (saved.error.code === sqlstates.draftVersionStale) return { success: false, error: 'conflict' }
    if (saved.error.code === sqlstates.draftNotSavable) return { success: false, error: 'not_found' }
    return unavailable(saved.error)
  }
  return { success: true, data: { version: saved.data as number } }
}

function unavailable(error: { code?: string; message: string }): SaveResult {
  // A code only: an error message can hold row data.
  console.error(`save-draft-web failed code=${error.code ?? 'unknown'}`)
  return { success: false, error: 'unavailable' }
}
