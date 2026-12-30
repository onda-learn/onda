import type { SupabaseClient } from '@supabase/supabase-js'
import { coverUrlsOfCourses } from '@/server/privileged/course-covers-server'
import type { Database } from '@/server/supabase/database.types'

// Adds each course's signed cover. A failed signing leaves the covers out: the theme artwork stands in.
export async function withCovers<T extends { id: string }>(
  client: SupabaseClient<Database>,
  memberId: string,
  courses: T[],
): Promise<(T & { cover?: string })[]> {
  const covers = await coverUrlsOfCourses(
    client,
    memberId,
    courses.map((c) => c.id),
  )
  return covers.success ? courses.map((c) => ({ ...c, cover: covers.data.get(c.id) })) : courses
}
