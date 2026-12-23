import { join } from 'node:path'
import postgres from 'postgres'
import { migrate } from './migrate.ts'

// Brings the database to the version of these migration files, and exits. The operator runs it, never the web app
// (ADR-0037). An optional argument names another directory of files. Exit 1 on a failing file or a database newer than the image.
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('db:migrate: DATABASE_URL is not set. Set it to the direct Postgres connection string.')
  process.exit(1)
}
const sql = postgres(databaseUrl, { max: 2, onnotice: () => {} })
try {
  const applied = await migrate(sql, process.argv[2] ?? join(process.cwd(), 'supabase/migrations'), (file) =>
    console.log(`db:migrate: applied ${file}`),
  )
  if (applied.length === 0) console.log('db:migrate: nothing to apply')
} catch (error) {
  console.error(`db:migrate: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
} finally {
  await sql.end()
}
