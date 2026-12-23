import { supabaseSettings } from '@/server/settings/supabase'

// Stops the server at start when a Supabase setting is missing. The build sets no setting, so it skips the check.
export function register() {
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  supabaseSettings()
}
