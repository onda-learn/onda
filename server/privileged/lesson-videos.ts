import { requireActiveMember } from '../auth/active-member.ts'
import { videoContentSchema } from '../lessons/lesson-content.ts'
import { fail, ok, type Result } from '../result.ts'
import { signReads } from './storage.ts'
import type { Deps } from './slide-images.ts'

// A signed video link lives an hour: a lesson is watched in far less, and a longer pause renews it (ADR-0013 decision 9).
// Storage checks the token on every range request, so a link that runs out mid-play fails and the player asks again.
export const VIDEO_URL_SECONDS = 3600

// A signed URL for the uploaded video of one activity. The activity is read through the member client, so RLS decides
// whether the caller may read the lesson; only then does the service client sign. Only a verified, kept `video` file gets a URL.
export async function videoUrl(
  deps: Pick<Deps, 'member' | 'service'>,
  memberId: string,
  activityId: string,
): Promise<Result<string>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const { data: activity, error } = await deps.member
    .from('lesson_activities')
    .select('file_id, content')
    .eq('id', activityId)
    .eq('kind', 'video')
    .maybeSingle()
  if (error) {
    console.error(`lesson-videos activity: ${error.code}: ${error.message}`)
    return fail('unavailable')
  }
  if (!activity?.file_id || !(videoContentSchema.safeParse(activity.content).data?.source === 'upload'))
    return fail('not_found')
  const { data: file, error: fileError } = await deps.service
    .from('files')
    .select('id')
    .eq('id', activity.file_id)
    .eq('purpose', 'video')
    .eq('status', 'verified')
    .eq('is_deleted', false)
    .maybeSingle()
  if (fileError) {
    console.error(`lesson-videos file: ${fileError.code}: ${fileError.message}`)
    return fail('unavailable')
  }
  if (!file) return fail('not_found')
  const urls = await signReads(deps.service, [{ id: file.id, purpose: 'video' }], VIDEO_URL_SECONDS)
  if (!urls.success) return urls
  const signed = urls.data.get(file.id)
  return signed ? ok(signed) : fail('not_found')
}
