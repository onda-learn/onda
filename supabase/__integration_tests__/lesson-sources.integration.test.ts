import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  canInsert,
  deleters,
  draftLesson,
  errorCode,
  insert,
  inserters,
  lessonTree,
  newFile,
  newReference,
  only,
  publish,
  readers,
  service,
  stored,
  update,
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

describe('lesson_sources: references', () => {
  const referenceRow = (lessonId: string, content: object = { title: 'T', text: 'Body' }) => ({
    id: crypto.randomUUID(),
    lesson_id: lessonId,
    kind: 'reference',
    content,
  })

  it('lets a member read the reference of a published lesson, and no other source of it', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    const reference = await newReference(t.lessonId)
    const fileId = await newFile('source_document')
    const document = (await insert(table, { lesson_id: t.lessonId, kind: 'document', file_id: fileId })).id as string
    await publish(t.lessonId, c.admin.id)
    expect(await readers(c, table, { id: reference })).toEqual(only('member', 'admin', 'other'))
    expect(await readers(c, table, { id: t.sourceId })).toEqual(only('member', 'admin'))
    expect(await readers(c, table, { id: document })).toEqual(only('member', 'admin'))
  })

  it('shows the reference of a draft to its author alone, and of a deleted lesson to nobody', async () => {
    const draft = await newReference((await lessonTree({ authorId: c.member.id })).lessonId)
    expect(await readers(c, table, { id: draft })).toEqual(only('member'))
    const t = await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })
    const gone = await newReference(t.lessonId)
    await update('lessons', { id: t.lessonId }, { is_deleted: true })
    expect(await readers(c, table, { id: gone })).toEqual(only())
  })

  it('lets only the author add a reference, and only to a draft', async () => {
    const make = (published: boolean) => async () => {
      const t = await lessonTree({ authorId: c.member.id, ...(published ? { publishedBy: c.admin.id } : {}) })
      const row = referenceRow(t.lessonId)
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make(false))).toEqual(only('member'))
    expect(await inserters(c, table, make(true))).toEqual(only())
  })

  it('holds a title of 1 to 120 characters and a text of 1 to 30,000', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const refused = [
      {},
      { title: 'T' },
      { text: 'Body' },
      { title: '', text: 'Body' },
      { title: 'T', text: '' },
      { title: 1, text: 'Body' },
      { title: 'T', text: ['Body'] },
      { title: 'x'.repeat(121), text: 'Body' },
      { title: 'T', text: 'x'.repeat(30_001) },
    ]
    for (const content of refused)
      expect(
        await errorCode(c.member.client.from(table).insert(referenceRow(lessonId, content))),
        JSON.stringify(content).slice(0, 60),
      ).toBe('23514')
    const full = referenceRow(lessonId, { title: 'ề'.repeat(120), text: 'ề'.repeat(30_000) })
    expect(await canInsert(c.member, table, full, { id: full.id })).toBe(true)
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

  it('accepts only document, note or reference as kind, and never changes it', async () => {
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
