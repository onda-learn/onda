import { fakeEmbedding } from '@/tests/support/fake-model'
import { draftLesson, insert, publish, share, update, videoContent, type Row } from '@/tests/support/onda-db'

export type Passage = { start: number; text: string }

// A lesson with one Video that has a transcript, written through the service client. `publishedBy` publishes it; `shared` leaves it shared.
export async function transcriptLesson(
  opts: {
    title?: string
    goal?: string
    transcript?: Passage[]
    publishedBy?: string
    shared?: boolean
    deleted?: boolean
  } = {},
) {
  const lessonId = await draftLesson({ title: opts.title ?? 'Lesson', goal: opts.goal ?? 'Goal' })
  const videoId = (
    await insert('lesson_activities', {
      lesson_id: lessonId,
      kind: 'video',
      position: 1,
      content: videoContent,
      transcript: opts.transcript ?? [{ start: 0, text: 'Plain words.' }],
    })
  ).id as string
  if (opts.shared) await share(lessonId)
  if (opts.publishedBy) await publish(lessonId, opts.publishedBy)
  if (opts.deleted) await update('lessons', { id: lessonId }, { is_deleted: true })
  return { lessonId, videoId }
}

// One piece written through the service client, with the fake model's vector for its text.
export const piece = (lessonId: string, model: string, extra: Row = {}) =>
  insert('lesson_passages', {
    lesson_id: lessonId,
    kind: 'summary',
    position: 1,
    text: 'Plain words.',
    embedding: JSON.stringify(fakeEmbedding('Plain words.')),
    embedding_model: model,
    ...extra,
  })
