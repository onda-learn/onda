import { jobs } from '../jobs/registry.ts'
import { startWorker } from './worker.ts'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('worker: DATABASE_URL is not set. Set it to the direct Postgres connection string.')
  process.exit(1)
}

let worker: Awaited<ReturnType<typeof startWorker>>
try {
  worker = await startWorker(jobs, { databaseUrl })
} catch (error) {
  console.error(
    `worker: cannot start. Check DATABASE_URL and that Postgres is reachable. ${error instanceof Error ? error.message : error}`,
  )
  process.exit(1)
}

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    worker.stop().then(
      () => process.exit(0),
      (error) => {
        console.error(`worker: stop failed. ${error instanceof Error ? error.message : error}`)
        process.exit(1)
      },
    )
  })
}
