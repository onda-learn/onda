import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { supabaseSettings } from '@/server/settings/supabase'

// Only server/privileged/ imports this file; lint enforces it (AD-3).
export function createServiceClient() {
  return createClient(supabaseSettings().url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
