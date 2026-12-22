import { PgBoss } from 'pg-boss'
import type { JobDef } from '../jobs/define-job.ts'

// How long a running job may take to finish after a stop signal.
export const STOP_LIMIT_MS = 30_000
export const INSTANCE_NAME = 'onda-worker'

// The job list is a parameter so tests can run a worker over their own jobs.
export async function startWorker(jobs: JobDef[], opts: { databaseUrl: string; instanceName?: string }) {
  // Direct or session connection: a transaction pooler delays job pickup (ADR-0006).
  const boss = new PgBoss({ connectionString: opts.databaseUrl, instanceName: opts.instanceName ?? INSTANCE_NAME })
  boss.on('error', (error) => console.error(`worker error: ${error.message}`))
  try {
    await boss.start()
    for (const job of jobs) {
      await boss.createQueue(job.name)
      // The registry owns the limit, so a changed limit reaches an existing queue.
      await boss.updateQueue(job.name, { retryLimit: job.retryLimit })
      await boss.work(job.name, async ([item]) => {
        if (!item) return
        try {
          await job.run(item.data)
        } catch (error) {
          // Never log the payload: it can hold member text.
          console.error(`job failed kind=${job.name} id=${item.id} error=${error instanceof Error ? error.message : String(error)}`)
          throw error
        }
      })
    }
  } catch (error) {
    await boss.stop({ graceful: false }).catch(() => {})
    throw error
  }
  console.log('worker ready')
  return { stop: () => boss.stop({ graceful: true, timeout: STOP_LIMIT_MS }) }
}
