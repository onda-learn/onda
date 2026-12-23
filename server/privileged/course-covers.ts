import { requireActiveMember } from '../auth/active-member.ts'
import { fail, ok, type Result } from '../result.ts'
import { signReads } from './storage.ts'
import { READ_URL_SECONDS, type Deps } from './slide-images.ts'

// A signed URL for a course cover. The course is read through the member client, so RLS decides whether the caller may
// read it (ADR-0040 decision 7); only then does the service client sign. No readable course or no cover gives `null`.
export async function courseCoverUrl(
  deps: Pick<Deps, 'member' | 'service'>,
  memberId: string,
  courseId: string,
): Promise<Result<string | null>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  const { data: course, error } = await deps.member
    .from('courses')
    .select('cover_file_id')
    .eq('id', courseId)
    .maybeSingle()
  if (error) {
    console.error(`course-covers course: ${error.code}: ${error.message}`)
    return fail('unavailable')
  }
  if (!course?.cover_file_id) return ok(null)
  const { data: file, error: fileError } = await deps.service
    .from('files')
    .select('id')
    .eq('id', course.cover_file_id)
    .eq('purpose', 'course_cover')
    .eq('status', 'verified')
    .eq('is_deleted', false)
    .maybeSingle()
  if (fileError) {
    console.error(`course-covers file: ${fileError.code}: ${fileError.message}`)
    return fail('unavailable')
  }
  if (!file) return ok(null)
  const urls = await signReads(deps.service, [{ id: file.id, purpose: 'course_cover' }], READ_URL_SECONDS)
  if (!urls.success) return urls
  return ok(urls.data.get(file.id) ?? null)
}

// Signed cover URLs for many courses in two reads and one signing. Courses are read through the member client, so RLS decides
// which the caller may read; a course the caller cannot read, or one without a verified cover, has no entry.
export async function courseCoverUrls(
  deps: Pick<Deps, 'member' | 'service'>,
  memberId: string,
  courseIds: string[],
): Promise<Result<Map<string, string>>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  if (courseIds.length === 0) return ok(new Map())
  const { data: courses, error } = await deps.member
    .from('courses')
    .select('id, cover_file_id')
    .in('id', courseIds)
    .not('cover_file_id', 'is', null)
  if (error) {
    console.error(`course-covers courses: ${error.code}: ${error.message}`)
    return fail('unavailable')
  }
  if (courses.length === 0) return ok(new Map())
  const { data: files, error: fileError } = await deps.service
    .from('files')
    .select('id')
    .in(
      'id',
      courses.map((c) => c.cover_file_id!),
    )
    .eq('purpose', 'course_cover')
    .eq('status', 'verified')
    .eq('is_deleted', false)
  if (fileError) {
    console.error(`course-covers files: ${fileError.code}: ${fileError.message}`)
    return fail('unavailable')
  }
  const urls = await signReads(
    deps.service,
    files.map((f) => ({ id: f.id, purpose: 'course_cover' as const })),
    READ_URL_SECONDS,
  )
  if (!urls.success) return urls
  return ok(
    new Map(
      courses.flatMap((c) =>
        urls.data.has(c.cover_file_id!) ? [[c.id, urls.data.get(c.cover_file_id!)!] as const] : [],
      ),
    ),
  )
}
