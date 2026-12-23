import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canInsert,
  deleters,
  draftLesson,
  errorCode,
  inserters,
  lessonTree,
  newFile,
  only,
  readers,
  service,
  stored,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lesson_sources'
const noteRow = (lessonId: string) => ({
  id: crypto.randomUUID(),
  lesson_id: lessonId,
  kind: 'note',
  content: { text: 'Hi' },
})

describe('lesson_sources: create', () => {
  it('lets only the author add a source to a draft', async () => {
    const make = async () => {
      const row = noteRow(await draftLesson({ created_by: c.member.id }))
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('member'))
  })

  it('refuses adding a source to a published lesson', async () => {
    const make = async () => {
      const row = noteRow((await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).lessonId)
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make)).toEqual(only())
  })

  it('records the creating author', async () => {
    const row = noteRow(await draftLesson({ created_by: c.member.id }))
    expect(await canInsert(c.member, table, row, { id: row.id })).toBe(true)
    expect(await stored(table, { id: row.id })).toMatchObject({ created_by: c.member.id, updated_by: c.member.id })
  })
})

describe('lesson_sources: read', () => {
  it('shows a source to its author in every status, to an admin once shared or published, and to no one else', async () => {
    const draft = (await lessonTree({ authorId: c.member.id })).sourceId
    const shared = (await lessonTree({ authorId: c.member.id, shared: true })).sourceId
    const published = (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).sourceId
    const gone = (await lessonTree({ authorId: c.member.id, deleted: true })).sourceId
    expect(await readers(c, table, { id: draft })).toEqual(only('member'))
    expect(await readers(c, table, { id: shared })).toEqual(only('member', 'admin'))
    expect(await readers(c, table, { id: published })).toEqual(only('member', 'admin'))
    expect(await readers(c, table, { id: gone })).toEqual(only())
  })
})

describe('lesson_sources: update', () => {
  it('lets only the author change a source of a draft', async () => {
    expect(
      await updaters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).sourceId }), {
        content: { text: 'Changed' },
      }),
    ).toEqual(only('member'))
  })

  it('refuses every change to a source of a published lesson', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({ id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).sourceId }),
        { content: { text: 'Changed' } },
      ),
    ).toEqual(only())
  })
})

describe('lesson_sources: delete', () => {
  it('lets only the author hard-delete a source of a draft', async () => {
    expect(
      await deleters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).sourceId })),
    ).toEqual(only('member'))
  })

  it('refuses deleting a source of a published lesson', async () => {
    expect(
      await deleters(c, table, async () => ({
        id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).sourceId,
      })),
    ).toEqual(only())
  })
})

describe('lesson_sources: constraints', () => {
  it('sets file_id exactly when kind is document', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const fileId = await newFile('source_document')
    expect(await errorCode(c.member.client.from(table).insert({ lesson_id: lessonId, kind: 'document' }))).toBe('23514')
    expect(
      await errorCode(c.member.client.from(table).insert({ lesson_id: lessonId, kind: 'note', file_id: fileId })),
    ).toBe('23514')
    const doc = { id: crypto.randomUUID(), lesson_id: lessonId, kind: 'document', file_id: fileId }
    expect(await canInsert(c.member, table, doc, { id: doc.id })).toBe(true)
  })

  it('accepts only document or note as kind, and never changes it', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    expect(await errorCode(c.member.client.from(table).insert({ lesson_id: lessonId, kind: 'link' }))).toBe('23514')
    const fileId = await newFile('source_document')
    const { sourceId } = await lessonTree({ authorId: c.member.id })
    const { error } = await service
      .from(table)
      .update({ kind: 'document', file_id: fileId, content: {} })
      .eq('id', sourceId)
    expect(error?.code).toBe('23514')
  })

  it('keeps content a JSON object of at most 256 KiB', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    expect(
      await errorCode(c.member.client.from(table).insert({ lesson_id: lessonId, kind: 'note', content: 'x' })),
    ).toBe('23514')
    expect(
      await errorCode(
        c.member.client
          .from(table)
          .insert({ lesson_id: lessonId, kind: 'note', content: { text: 'x'.repeat(256 * 1024) } }),
      ),
    ).toBe('23514')
    const ok = { ...noteRow(lessonId), content: { text: 'x'.repeat(200 * 1024) } }
    expect(await canInsert(c.member, table, ok, { id: ok.id })).toBe(true)
  })
})
