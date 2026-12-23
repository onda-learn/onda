import { join } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import pkg from '@/package.json'
import { databaseState, type DatabaseState } from '@/server/migrations/plan'
import { migrationFiles } from '@/server/migrations/migrate'
import type { Database } from '@/server/supabase/database.types'

export const defaultMigrationsDir = () => join(process.cwd(), 'supabase/migrations')

// The version report (E12-REQ-15, ADR-0037 decision 11): the image's version and whether the database matches it. Nothing else.
export async function versionReport(
  service: SupabaseClient<Database>,
  dir = defaultMigrationsDir(),
): Promise<{ version: string; database: DatabaseState }> {
  const { data, error } = await service.rpc('latest_migration_version')
  if (error) throw new Error('the database version cannot be read')
  return { version: pkg.version, database: databaseState(migrationFiles(dir), data) }
}
