import type { SupabaseClient } from '@supabase/supabase-js'
import { createWorkerServiceClient } from '../privileged/worker-service-client.ts'
import { defaultLocale } from '../settings/default-locale.ts'
import { loadStarter, pickLanguages } from './load.ts'

// Loads Onda's course about Onda, and exits. The operator runs it once, after the first admin exists.
// Arguments: `en`, `vi` or both; none takes the installation's default language.
try {
  const languages = pickLanguages(process.argv.slice(2), defaultLocale())
  await loadStarter(createWorkerServiceClient() as unknown as SupabaseClient, languages, (line) =>
    console.log(`starter: ${line}`),
  )
} catch (error) {
  console.error(`starter: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
}
