import type postgres from 'postgres'
import { embed, embeddingModel } from '../agents/gateway.ts'
import { ModelError } from '../agents/model-types.ts'
import { buildPassages } from './build-passages.ts'
import type { Passage } from './parse-transcript.ts'

type Lesson = { id: string; title: string; goal: string }

// Makes the pieces of every published lesson that has none, or whose pieces another embedding model made. It reads
// lesson text as the worker, not as a member: it is bookkeeping, and only the search is a member's act. A lesson is
// replaced in one transaction, so a reader sees the old pieces or the new ones. One failing lesson does not stop the
// others, and the next run tries it again.
export async function indexLessons(sql: postgres.Sql, opts: { env?: Record<string, string | undefined> } = {}) {
  const model = embeddingModel(opts.env)
  if (!model) {
    console.log('index lessons: ONDA_MODEL_EMBEDDING is not set, so nothing is indexed')
    return { indexed: 0, failed: 0, unavailable: true }
  }
  const lessons = await sql<Lesson[]>`
    select l.id, l.title, l.goal from public.lessons l
    where l.status = 'published' and not l.is_deleted
      and (not exists (select 1 from public.lesson_passages p where p.lesson_id = l.id)
        or exists (select 1 from public.lesson_passages p where p.lesson_id = l.id and p.embedding_model <> ${model}))
    order by l.published_at, l.id`
  let indexed = 0
  let failed = 0
  for (const lesson of lessons) {
    try {
      const videos = await sql<{ activityId: string; transcript: Passage[] | null }[]>`
        select a.id as "activityId", a.transcript from public.lesson_activities a
        where a.lesson_id = ${lesson.id} and a.kind = 'video' order by a.position`
      const pieces = buildPassages({ title: lesson.title, goal: lesson.goal, videos })
      const { vectors } = await embed(pieces.map((p) => p.text), { env: opts.env })
      await sql.begin(async (tx) => {
        await tx`delete from public.lesson_passages where lesson_id = ${lesson.id}`
        for (const [i, p] of pieces.entries()) {
          await tx`
            insert into public.lesson_passages (lesson_id, activity_id, kind, position, start_seconds, text, embedding, embedding_model)
            values (${lesson.id}, ${p.activityId}, ${p.kind}, ${p.position}, ${p.startSeconds}, ${p.text}, ${JSON.stringify(vectors[i])}::extensions.vector, ${model})`
        }
      })
      indexed++
    } catch (error) {
      failed++
      // The lesson's id and a code: an error message can hold the text that was sent.
      console.error(`index lessons: lesson ${lesson.id} failed code=${error instanceof ModelError ? error.code : 'database_error'}`)
    }
  }
  return { indexed, failed, unavailable: false }
}
