import postgres from 'postgres'
import { indexLessons } from '../lessons/index-lessons.ts'

// Indexes the lessons that wait, once, and exits. The worker does the same every five minutes. Exit 1 when no embedding
// model is set or a lesson failed, so a script or an operator sees it.
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('index:lessons: DATABASE_URL is not set. Set it to the direct Postgres connection string.')
  process.exit(1)
}
const sql = postgres(databaseUrl, { max: 2 })
try {
  const { indexed, failed, unavailable } = await indexLessons(sql)
  if (!unavailable)
    console.log(`index:lessons: indexed ${indexed} ${indexed === 1 ? 'lesson' : 'lessons'}, ${failed} failed`)
  process.exitCode = unavailable || failed > 0 ? 1 : 0
} catch (error) {
  console.error(`index:lessons: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
} finally {
  await sql.end()
}
