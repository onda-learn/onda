import type postgres from 'postgres'
import { embed, embeddingModel } from '../agents/gateway.ts'
import { ModelError } from '../agents/model-types.ts'
import { buildPassages } from './build-passages.ts'
import { slidesContentSchema, type Slide } from './lesson-content.ts'
import type { Passage } from './parse-transcript.ts'

type Lesson = { id: string; title: string; goal: string; edition: number }

// Makes the pieces of every published lesson that has none, or whose pieces another embedding model made. It reads
// lesson text and references, never a note, as the worker, not as a member: it is bookkeeping, and only the search is a member's act. A lesson is
// replaced in one transaction, so a reader sees the old pieces or the new ones. One failing lesson does not stop the
// others, and the next run tries it again. A lesson that an update changed while its text was embedded is left to that run.
export async function indexLessons(sql: postgres.Sql, opts: { env?: Record<string, string | undefined> } = {}) {
  const model = embeddingModel(opts.env)
  if (!model) {
    console.log('index lessons: ONDA_MODEL_EMBEDDING is not set, so nothing is indexed')
    return { indexed: 0, failed: 0, unavailable: true }
  }
  const lessons = await sql<Lesson[]>`
    select l.id, l.title, l.goal, l.edition from public.lessons l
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
        where a.lesson_id = ${lesson.id} and a.kind = 'video' and a.retired_at is null order by a.position`
      const decks = await sql<{ activityId: string; content: unknown }[]>`
        select a.id as "activityId", a.content from public.lesson_activities a
        where a.lesson_id = ${lesson.id} and a.kind = 'slides' and a.retired_at is null order by a.position`
      // The database refuses slides that break the shape, so a failed parse only skips a row that cannot be there.
      const slides = decks.flatMap((d) => {
        const parsed = slidesContentSchema.safeParse(d.content)
        return parsed.success ? [{ activityId: d.activityId, slides: parsed.data.slides as Slide[] }] : []
      })
      // The worker reads past RLS, and every member who opens the lesson reads the pieces: only the kind filter keeps notes out.
      const references = await sql<{ title: string; text: string }[]>`
        select s.content->>'title' as title, s.content->>'text' as text from public.lesson_sources s
        where s.lesson_id = ${lesson.id} and s.kind = 'reference' order by s.content->'position', s.created_at, s.id`
      const pieces = buildPassages({ title: lesson.title, goal: lesson.goal, videos, slides, references })
      const { vectors } = await embed(
        pieces.map((p) => p.text),
        { env: opts.env },
      )
      const stored = await sql.begin(async (tx) => {
        // The lock orders this write against an update of the lesson.
        const [now] = await tx`select edition from public.lessons where id = ${lesson.id} for update`
        if (now?.edition !== lesson.edition) return false
        await tx`delete from public.lesson_passages where lesson_id = ${lesson.id}`
        for (const [i, p] of pieces.entries()) {
          // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one transaction has one connection
          await tx`
            insert into public.lesson_passages (lesson_id, activity_id, kind, position, start_seconds, text, embedding, embedding_model)
            values (${lesson.id}, ${p.activityId}, ${p.kind}, ${p.position}, ${p.startSeconds}, ${p.text}, ${JSON.stringify(vectors[i])}::extensions.vector, ${model})`
        }
        return true
      })
      if (stored) indexed++
    } catch (error) {
      failed++
      // The lesson's id and a code: an error message can hold the text that was sent.
      console.error(
        `index lessons: lesson ${lesson.id} failed code=${error instanceof ModelError ? error.code : 'database_error'}`,
      )
    }
  }
  return { indexed, failed, unavailable: false }
}
