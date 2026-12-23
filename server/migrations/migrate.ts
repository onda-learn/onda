import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type postgres from 'postgres'
import { nameOf, planMigrations, versionOf } from './plan.ts'

// One number for every Onda installation: a second run waits for the first (ADR-0037 decision 7).
const LOCK_KEY = 7_040_231

export const migrationFiles = (dir: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()

// Applies the pending files in name order, one transaction for each file together with its record. Returns the files it
// applied. Throws at the first failure, naming the file; earlier files stay applied.
export async function migrate(
  sql: postgres.Sql,
  dir: string,
  onApplied: (file: string) => void = () => {},
): Promise<string[]> {
  const lock = await sql.reserve()
  try {
    await lock`select pg_advisory_lock(${LOCK_KEY})`
    await sql`create schema if not exists supabase_migrations`
    await sql`create table if not exists supabase_migrations.schema_migrations (version text not null primary key, statements text[], name text)`
    const recorded = await sql<{ version: string }[]>`select version from supabase_migrations.schema_migrations`
    const plan = planMigrations(
      migrationFiles(dir),
      recorded.map((r) => r.version),
    )
    if ('unknown' in plan)
      throw new Error(
        `the database records ${plan.unknown.length} migration(s) this image does not hold (${plan.unknown.join(', ')}). It is newer than the image.`,
      )

    const applied: string[] = []
    for (const file of plan.pending) {
      const text = readFileSync(join(dir, file), 'utf8')
      try {
        await sql.begin(async (tx) => {
          await tx.unsafe(text)
          await tx`insert into supabase_migrations.schema_migrations (version, statements, name) values (${versionOf(file)}, ${[text]}, ${nameOf(file)})`
        })
      } catch (error) {
        throw new Error(`${file} failed: ${error instanceof Error ? error.message : error}`)
      }
      applied.push(file)
      onApplied(file)
    }
    return applied
  } finally {
    await lock`select pg_advisory_unlock(${LOCK_KEY})`.catch(() => {})
    lock.release()
  }
}
