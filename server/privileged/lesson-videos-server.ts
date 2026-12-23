import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { videoUrl } from '@/server/privileged/lesson-videos'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client for the app. Tests call lesson-videos.ts with their own.
export const videoUrlOfActivity = (member: SupabaseClient<Database>, memberId: string, activityId: string) =>
  videoUrl({ member, service: createServiceClient() }, memberId, activityId)
