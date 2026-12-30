import type postgres from 'postgres'
import { asMember, type Db } from '../agents/member-sql.ts'
import { embed } from '../agents/gateway.ts'
import { ModelError } from '../agents/model-types.ts'

export type LessonHit = {
  id: string
  lessonId: string
  activityId: string | null
  kind: 'summary' | 'transcript' | 'slide' | 'reference'
  position: number
  startSeconds: number | null
  text: string
  score: number
}

// The pieces of lesson text that fit a question best, among those the member may read. The question is embedded by
// the gateway, and the search runs as the member, so RLS drops every piece of a lesson they cannot read.
// "unavailable": no embedding model is set.
export const searchLessons = (sql: postgres.Sql, memberId: string, question: string, opts: SearchOpts = {}) =>
  searchLessonsAs((fn) => asMember(sql, memberId, true, fn), question, opts)

type SearchOpts = { limit?: number; env?: Record<string, string | undefined> }

// The same search for a caller that already acts as the member, such as an agent tool.
export async function searchLessonsAs(
  run: <T>(fn: (tx: Db) => Promise<T>) => Promise<T>,
  question: string,
  opts: SearchOpts = {},
): Promise<{ ok: true; hits: LessonHit[] } | { ok: false; reason: 'unavailable' }> {
  let embedded: Awaited<ReturnType<typeof embed>>
  try {
    embedded = await embed([question], { env: opts.env })
  } catch (error) {
    if (error instanceof ModelError && error.code === 'no_embedding_model') return { ok: false, reason: 'unavailable' }
    throw error
  }
  const rows = await run(
    (tx) => tx<(Omit<LessonHit, 'startSeconds'> & { startSeconds: string | null })[]>`
    select id, lesson_id as "lessonId", activity_id as "activityId", kind, position, start_seconds as "startSeconds", text, score
    from public.search_lesson_passages(${question}, ${JSON.stringify(embedded.vectors[0])}::extensions.vector, ${embedded.model}, ${opts.limit ?? 8})`,
  )
  return {
    ok: true,
    hits: rows.map((r) => ({ ...r, startSeconds: r.startSeconds === null ? null : Number(r.startSeconds) })),
  }
}
