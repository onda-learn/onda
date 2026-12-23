import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { courseCoverUrl } from '@/server/privileged/course-covers'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client for the app. Tests call course-covers.ts with their own.
export const coverUrlOfCourse = (member: SupabaseClient<Database>, memberId: string, courseId: string) => courseCoverUrl({ member, service: createServiceClient() }, memberId, courseId)
