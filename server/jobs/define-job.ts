import type postgres from 'postgres'
import type { z } from 'zod'

// What a handler gets besides its payload. `sql` is the worker's own Postgres connection.
export type JobContext = { sql: postgres.Sql; retryCount: number; retryLimit: number }

export type JobDef<S extends z.ZodType = z.ZodType> = {
  name: string
  schema: S
  retryLimit: number
  // A job that sends no heartbeat for this long is retried, then failed. Unset: only expiry ends a hung job.
  heartbeatSeconds?: number
  // How often an idle worker looks for this job. Unset: pg-boss's default of two seconds.
  pollingSeconds?: number
  // `short`: one job may wait for each `singletonKey`. Unset: the queue's default.
  policy?: 'short'
  // A five-field cron expression, in UTC. Unset: the job runs only when something enqueues it.
  cron?: string
  // Receives the payload of a job that failed for good without its handler finishing, such as a lost worker.
  deadLetter?: JobDef
  // Parses first, so a payload that fails its schema never reaches the handler.
  run: (payload: unknown, ctx: JobContext) => Promise<void>
}

export function defineJob<S extends z.ZodType>(
  name: string,
  schema: S,
  handler: (payload: z.output<S>, ctx: JobContext) => Promise<void>,
  retryLimit: number,
  options: {
    heartbeatSeconds?: number
    pollingSeconds?: number
    policy?: 'short'
    cron?: string
    deadLetter?: JobDef
  } = {},
): JobDef<S> {
  return { name, schema, retryLimit, ...options, run: async (payload, ctx) => handler(schema.parse(payload), ctx) }
}
