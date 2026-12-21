import { spawnSync } from 'node:child_process'
import { localStack } from '../tests/support/stack.ts'

// Runs a shell command with the running local stack's URL and keys in its environment.
// The production build inlines NEXT_PUBLIC_* values, so it needs them before it starts.
const stack = localStack()
const env = {
  NEXT_PUBLIC_SUPABASE_URL: stack.url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: stack.anonKey,
  SUPABASE_SERVICE_ROLE_KEY: stack.serviceKey,
  DATABASE_URL: stack.dbUrl,
  ...process.env,
}
const run = spawnSync(process.argv.slice(2).join(' '), { shell: true, stdio: 'inherit', env })
process.exit(run.status ?? 1)
