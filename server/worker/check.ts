import { PgBoss } from 'pg-boss'
import { INSTANCE_NAME } from './worker.ts'

// Exit 0 when a worker has reported in recently, 1 otherwise. For an operator or a container health check.
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('check: DATABASE_URL is not set.')
  process.exit(1)
}

// Read-only: it neither migrates, nor supervises, nor registers itself.
const boss = new PgBoss({
  connectionString: databaseUrl,
  registerInstance: false,
  migrate: false,
  supervise: false,
  schedule: false,
})
boss.on('error', () => {})
let alive = false
try {
  await boss.start()
  alive = (await boss.getInstances()).some((i) => i.name === INSTANCE_NAME && i.live)
} catch (error) {
  console.error(`check: ${error instanceof Error ? error.message : error}`)
}
await boss.stop().catch(() => {})
console.log(alive ? 'worker alive' : 'worker not alive')
process.exit(alive ? 0 : 1)
