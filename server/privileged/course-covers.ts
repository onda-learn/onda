import { requireActiveMember } from '../auth/active-member.ts'
import { fail, ok, type Result } from '../result.ts'
import { readByIds } from '../supabase/read-all.ts'
import { signReads } from './storage.ts'
import { READ_URL_SECONDS, type Deps } from './slide-images.ts'

// A preset path or signed upload URL. An unreadable course or missing cover gives null.
export async function courseCoverUrl(
  deps: Pick<Deps, 'member' | 'service'>,
  memberId: string,
  courseId: string,
): Promise<Result<string | null>> {
  const result = await courseCoverUrls(deps, memberId, [courseId])
  return result.success ? ok(result.data.get(courseId) ?? null) : result
}

// Preset paths and signed uploads for many courses in two reads and one signing. Courses are read through the member client, so RLS decides
// which the caller may read; a course the caller cannot read, or one without a verified cover, has no entry.
export async function courseCoverUrls(
  deps: Pick<Deps, 'member' | 'service'>,
  memberId: string,
  courseIds: string[],
): Promise<Result<Map<string, string>>> {
  const active = await requireActiveMember(deps.member, memberId)
  if (!active.success) return active
  if (courseIds.length === 0) return ok(new Map())
  const { rows: courses, error } = await readByIds(courseIds, (ids, from, to) =>
    deps.member.from('courses').select('id, cover_file_id, cover_preset').in('id', ids).order('id').range(from, to),
  )
  if (error) {
    console.error(`course-covers courses: ${error.code}: ${error.message}`)
    return fail('unavailable')
  }
  const covers = new Map<string, string>()
  const uploads = new Map<string, string>()
  for (const course of courses) {
    if (course.cover_preset) covers.set(course.id, '/course-covers/' + course.cover_preset + '.webp')
    if (course.cover_file_id) uploads.set(course.id, course.cover_file_id)
  }
  if (uploads.size === 0) return ok(covers)
  const { rows: files, error: fileError } = await readByIds([...uploads.values()], (ids, from, to) =>
    deps.service
      .from('files')
      .select('id')
      .in('id', ids)
      .eq('purpose', 'course_cover')
      .eq('status', 'verified')
      .eq('is_deleted', false)
      .order('id')
      .range(from, to),
  )
  if (fileError) {
    console.error(`course-covers files: ${fileError.code}: ${fileError.message}`)
    return covers.size ? ok(covers) : fail('unavailable')
  }
  const urls = await signReads(
    deps.service,
    files.map((f) => ({ id: f.id, purpose: 'course_cover' as const })),
    READ_URL_SECONDS,
  )
  if (!urls.success) return covers.size ? ok(covers) : urls
  for (const [courseId, fileId] of uploads) {
    const url = urls.data.get(fileId)
    if (url) covers.set(courseId, url)
  }
  return ok(covers)
}
