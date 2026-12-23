import { PgBoss, type Db } from 'pg-boss'
import type postgres from 'postgres'
import type { z } from 'zod'
import type { JobDef } from './define-job.ts'

// Lets pg-boss run its statements on the caller's open transaction, so the job commits or rolls back with it.
export const txDb = (tx: postgres.TransactionSql): Db => ({
  executeSql: async (text, values) => ({ rows: [...(await tx.unsafe(text, (values ?? []) as never[]))] }),
})

// Returns the job id. The queue exists once a worker has started; no web request needs the worker itself.
export async function enqueue<S extends z.ZodType>(
  tx: postgres.TransactionSql,
  job: JobDef<S>,
  payload: z.input<S>,
): Promise<string> {
  const db = txDb(tx)
  const id = await new PgBoss({ db }).send(job.name, job.schema.parse(payload) as object, { db })
  if (!id) throw new Error(`enqueue ${job.name}: no job created`)
  return id
}

// One waiting job for each key: a job that has not started moves to `startAfter`, and none waiting gets a new one (the
// queue's `upsert` by `singletonKey`, on a queue with the `short` policy).
export async function enqueueLater(
  sql: postgres.Sql,
  name: string,
  payload: object,
  singletonKey: string,
  startAfter: Date,
) {
  await sql.begin(async (tx) => {
    const db = txDb(tx)
    await new PgBoss({ db }).upsert(name, payload, { singletonKey, startAfter, db })
  })
}
