import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readOceanFacts } from '@/server/privileged/ocean-reads'
import { createServiceClient } from '@/server/privileged/service-client'
import type { Database } from '@/server/supabase/database.types'

// Binds the service client for the app. Tests call ocean-reads.ts with their own clients.
export const oceanFacts = (member: SupabaseClient<Database>, memberId: string) =>
  readOceanFacts({ member, service: createServiceClient() }, memberId)
