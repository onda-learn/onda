import { createClient } from '@supabase/supabase-js'
import { supabaseSettings } from '../settings/supabase.ts'
import type { Database } from '../supabase/database.types.ts'

// The worker has no Next runtime, so it builds its own service client from the app's variables (ADR-0011). Only a tool that
// stores a file uses it. Relative imports: the worker runs this file without the `@/` alias.
export function createWorkerServiceClient() {
  return createClient<Database>(supabaseSettings().url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
