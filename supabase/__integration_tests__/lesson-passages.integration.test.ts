import { beforeAll, describe, expect, it } from 'vitest'
import { fakeEmbedding } from '@/tests/support/fake-model'
import {
  callers,
  deleters,
  errorCode,
  inserters,
  only,
  readers,
  service,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'
import { piece, transcriptLesson } from '@/tests/support/passages'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lesson_passages'
const model = 'openai-compatible:rls-test'

describe('lesson_passages: read', () => {
  it('shows the pieces of a published lesson to active members and admins', async () => {
    const { lessonId } = await transcriptLesson({ publishedBy: c.admin.id })
    const { id } = await piece(lessonId, model)
    expect(await readers(c, table, { id })).toEqual(only('admin', 'member', 'other'))
  })

  it('shows nobody the pieces of a draft lesson', async () => {
    const { lessonId } = await transcriptLesson()
    const { id } = await piece(lessonId, model)
    expect(await readers(c, table, { id })).toEqual(only())
  })

  it('shows nobody the pieces of a deleted lesson', async () => {
    const { lessonId } = await transcriptLesson({ publishedBy: c.admin.id, deleted: true })
    const { id } = await piece(lessonId, model)
    expect(await readers(c, table, { id })).toEqual(only())
  })
})

describe('lesson_passages: write', () => {
  it('lets no caller create, change or delete a piece', async () => {
    const { lessonId } = await transcriptLesson({ publishedBy: c.admin.id })
    const make = async () => {
      const id = crypto.randomUUID()
      return {
        row: {
          id,
          lesson_id: lessonId,
          kind: 'summary',
          position: 1,
          text: 'x',
          embedding: JSON.stringify([1]),
          embedding_model: model,
        },
        key: { id },
      }
    }
    expect(await inserters(c, table, make)).toEqual(only())
    const { id } = await piece(lessonId, model, { position: 2 })
    expect(await updaters(c, table, async () => ({ id }), { text: 'changed' })).toEqual(only())
    expect(await deleters(c, table, async () => ({ id }))).toEqual(only())
  })
})

describe('lesson_passages: constraints', () => {
  it('holds a transcript piece only with its video and start, and a summary piece with neither', async () => {
    const { lessonId, videoId } = await transcriptLesson()
    const embedding = JSON.stringify(fakeEmbedding('x'))
    const base = { lesson_id: lessonId, text: 'x', embedding, embedding_model: model }
    expect(await errorCode(service.from(table).insert({ ...base, kind: 'transcript', position: 1 }))).toBe('23514')
    expect(
      await errorCode(service.from(table).insert({ ...base, kind: 'transcript', position: 1, activity_id: videoId })),
    ).toBe('23514')
    expect(
      await errorCode(
        service.from(table).insert({ ...base, kind: 'summary', position: 1, activity_id: videoId, start_seconds: 0 }),
      ),
    ).toBe('23514')
    expect(
      await errorCode(
        service
          .from(table)
          .insert({ ...base, kind: 'transcript', position: 1, activity_id: videoId, start_seconds: 4.5 }),
      ),
    ).toBeNull()
  })

  it('holds a slide piece only with its activity and no start', async () => {
    const { lessonId, videoId } = await transcriptLesson()
    const embedding = JSON.stringify(fakeEmbedding('x'))
    const base = { lesson_id: lessonId, text: 'x', embedding, embedding_model: model, kind: 'slide' }
    expect(await errorCode(service.from(table).insert({ ...base, position: 1 }))).toBe('23514')
    expect(
      await errorCode(service.from(table).insert({ ...base, position: 1, activity_id: videoId, start_seconds: 1 })),
    ).toBe('23514')
    expect(await errorCode(service.from(table).insert({ ...base, position: 1, activity_id: videoId }))).toBeNull()
  })

  it('holds a reference piece with no activity and no start', async () => {
    const { lessonId, videoId } = await transcriptLesson()
    const embedding = JSON.stringify(fakeEmbedding('x'))
    const base = { lesson_id: lessonId, text: 'x', embedding, embedding_model: model, kind: 'reference', position: 1 }
    expect(await errorCode(service.from(table).insert({ ...base, activity_id: videoId }))).toBe('23514')
    expect(await errorCode(service.from(table).insert({ ...base, start_seconds: 1 }))).toBe('23514')
    expect(await errorCode(service.from(table).insert(base))).toBeNull()
  })

  it('requires the video to belong to the lesson, and one position once per lesson', async () => {
    const mine = await transcriptLesson()
    const other = await transcriptLesson()
    const base = { text: 'x', embedding: JSON.stringify(fakeEmbedding('x')), embedding_model: model }
    expect(
      await errorCode(
        service.from(table).insert({
          ...base,
          lesson_id: mine.lessonId,
          kind: 'transcript',
          position: 1,
          activity_id: other.videoId,
          start_seconds: 0,
        }),
      ),
    ).toBe('23503')
    expect(
      await errorCode(service.from(table).insert({ ...base, lesson_id: mine.lessonId, kind: 'summary', position: 1 })),
    ).toBeNull()
    expect(
      await errorCode(service.from(table).insert({ ...base, lesson_id: mine.lessonId, kind: 'summary', position: 1 })),
    ).toBe('23505')
  })

  it('holds 1 to 2,000 characters of text', async () => {
    const { lessonId } = await transcriptLesson()
    const base = {
      lesson_id: lessonId,
      kind: 'summary',
      embedding: JSON.stringify(fakeEmbedding('x')),
      embedding_model: model,
    }
    expect(await errorCode(service.from(table).insert({ ...base, position: 1, text: '' }))).toBe('23514')
    expect(await errorCode(service.from(table).insert({ ...base, position: 2, text: 'x'.repeat(2001) }))).toBe('23514')
    expect(await errorCode(service.from(table).insert({ ...base, position: 3, text: 'x'.repeat(2000) }))).toBeNull()
  })

  it('generates the search text without accents, and refuses a write to it', async () => {
    const { lessonId } = await transcriptLesson()
    const { id, search_text } = (await piece(lessonId, model, { text: 'Đường đi: Câu hỏi MỞ' })) as {
      id: string
      search_text: string
    }
    expect(search_text).toBe("'cau':3 'di':2 'duong':1 'hoi':4 'mo':5")
    expect(await errorCode(service.from(table).update({ search_text: "'x'" }).eq('id', id))).not.toBeNull()
  })
})
