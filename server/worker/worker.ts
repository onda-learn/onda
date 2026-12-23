import { PgBoss, type ConstructorOptions } from 'pg-boss'
import postgres from 'postgres'
import { flushTelemetry } from '../agents/telemetry.ts'
import type { JobDef } from '../jobs/define-job.ts'

// How long a running job may take to finish after a stop signal.
export const STOP_LIMIT_MS = 30_000
export const INSTANCE_NAME = 'onda-worker'

// The job list is a parameter so tests can run a worker over their own jobs.
export async function startWorker(
  jobs: JobDef[],
  opts: { databaseUrl: string; instanceName?: string; boss?: ConstructorOptions },
) {
  // Direct or session connection: a transaction pooler delays job pickup (ADR-0006).
  const boss = new PgBoss({
    connectionString: opts.databaseUrl,
    instanceName: opts.instanceName ?? INSTANCE_NAME,
    ...opts.boss,
  })
  // The handlers' own connection, for run bookkeeping. It connects on first use.
  const sql = postgres(opts.databaseUrl, { max: 2 })
  const registered = new Set<string>()
  const register = async (job: JobDef): Promise<void> => {
    if (registered.has(job.name)) return
    registered.add(job.name)
    // The dead-letter queue must exist before a queue names it.
    if (job.deadLetter) await register(job.deadLetter)
    await boss.createQueue(job.name, {
      ...(job.deadLetter ? { deadLetter: job.deadLetter.name } : {}),
      ...(job.policy ? { policy: job.policy } : {}),
    })
    // The registry owns the limits, so a changed limit reaches an existing queue.
    await boss.updateQueue(job.name, { retryLimit: job.retryLimit, heartbeatSeconds: job.heartbeatSeconds ?? null })
    // Every worker states the same schedule, so a changed expression reaches an existing one.
    if (job.cron) await boss.schedule(job.name, job.cron, {})
    await boss.work(job.name, { pollingIntervalSeconds: job.pollingSeconds }, async ([item]) => {
      if (!item) return
      try {
        await job.run(item.data, { sql, retryCount: item.retryCount, retryLimit: job.retryLimit })
      } catch (error) {
        // Never log the payload: it can hold member text.
        console.error(
          `job failed kind=${job.name} id=${item.id} error=${error instanceof Error ? error.message : String(error)}`,
        )
        throw error
      }
    })
  }
  boss.on('error', (error) => console.error(`worker error: ${error.message}`))
  try {
    await boss.start()
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- queues are created one by one at startup
    for (const job of jobs) await register(job)
  } catch (error) {
    await boss.stop({ graceful: false }).catch(() => {})
    await sql.end().catch(() => {})
    throw error
  }
  console.log('worker ready')
  return {
    stop: async () => {
      await boss.stop({ graceful: true, timeout: STOP_LIMIT_MS })
      await flushTelemetry()
      await sql.end()
    },
  }
}
