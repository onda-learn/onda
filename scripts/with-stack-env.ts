import { spawnSync } from 'node:child_process'
import { localStack } from '../tests/support/stack.ts'

// Runs a shell command with the running local stack's URL and keys in its environment.
// The server reads these at start, so a command that starts it needs them first.
const stack = localStack()
const env = {
  SUPABASE_URL: stack.url,
  SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
  SUPABASE_SECRET_KEY: stack.secretKey,
  DATABASE_URL: stack.dbUrl,
  ...process.env,
}
const run = spawnSync(process.argv.slice(2).join(' '), { shell: true, stdio: 'inherit', env })
process.exit(run.status ?? 1)
