import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course } from '@/features/learning/components/lesson-list'
import { compareExplore } from '@/features/learning/services/choose-my-courses'
import { listLessons } from '@/features/learning/services/lesson-reads'
import { coverUrlsOfCourses } from '@/server/privileged/course-covers-server'
import { ok, type Result } from '@/server/result'
import type { Database } from '@/server/supabase/database.types'

// Adds each course's signed cover. A failed signing leaves the covers out: the theme artwork stands in.
export async function withCovers(
  client: SupabaseClient<Database>,
  memberId: string,
  courses: Course[],
): Promise<Course[]> {
  const covers = await coverUrlsOfCourses(
    client,
    memberId,
    courses.map((c) => c.id),
  )
  return covers.success ? courses.map((c) => ({ ...c, cover: covers.data.get(c.id) })) : courses
}

// Every course the member can read, in discovery order (E13-REQ-30). Progress counts match the home card and the map.
export async function listExplore(client: SupabaseClient<Database>, memberId: string): Promise<Result<Course[]>> {
  const list = await listLessons(client, memberId)
  if (!list.success) return list
  return ok(await withCovers(client, memberId, [...list.data.courses].sort(compareExplore)))
}
