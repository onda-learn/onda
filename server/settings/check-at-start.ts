import { supabaseSettings } from '@/server/settings/supabase'

// A throw from the instrumentation hook leaves Next.js serving errors, so a missing setting logs its name and exits.
export function checkSettingsAtStart() {
  try {
    supabaseSettings()
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
