import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  deleters,
  draftLesson,
  errorCode,
  inserters,
  lessonTree,
  newFlashcard,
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

const table = 'lesson_flashcards'
const row = (lessonId: string, position = 1) => ({
  id: crypto.randomUUID(),
  lesson_id: lessonId,
  position,
  front: 'Front',
  back: 'Back',
})
const code = async (r: Record<string, unknown>) => errorCode(service.from(table).insert(r))

describe('lesson_flashcards: create, read, update, delete follow the lesson (E09-REQ-1)', () => {
  it('lets only the author add a card to a draft, and nobody to a published lesson', async () => {
    const draft = async () => {
      const r = row(await draftLesson({ created_by: c.member.id }))
      return { row: r, key: { id: r.id } }
    }
    const published = async () => {
      const t = await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })
      const r = row(t.lessonId)
      return { row: r, key: { id: r.id } }
    }
    expect(await inserters(c, table, draft)).toEqual(only('member'))
    expect(await inserters(c, table, published)).toEqual(only())
  })

  it('shows a card to its author while the lesson is a draft, to active members once published, and to no one once deleted', async () => {
    const draft = await draftLesson({ created_by: c.member.id })
    expect(await readers(c, table, { id: await newFlashcard(draft) })).toEqual(only('member'))
    const t = await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })
    expect(await readers(c, table, { id: await newFlashcard(t.lessonId) })).toEqual(activeMembers)
    const gone = await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id, deleted: true })
    expect(await readers(c, table, { id: await newFlashcard(gone.lessonId) })).toEqual(only())
  })

  it('lets only the author change a card of a draft, and nobody a card of a published lesson', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({ id: await newFlashcard(await draftLesson({ created_by: c.member.id })) }),
        { front: 'New' },
      ),
    ).toEqual(only('member'))
    expect(
      await updaters(
        c,
        table,
        async () => ({
          id: await newFlashcard((await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).lessonId),
        }),
        { front: 'New' },
      ),
    ).toEqual(only())
  })

  it('lets only the author hard-delete a card of a draft', async () => {
    expect(
      await deleters(c, table, async () => ({
        id: await newFlashcard(await draftLesson({ created_by: c.member.id })),
      })),
    ).toEqual(only('member'))
    expect(
      await deleters(c, table, async () => ({
        id: await newFlashcard((await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).lessonId),
      })),
    ).toEqual(only())
    const id = await newFlashcard(await draftLesson({ created_by: c.member.id }))
    await c.member.client.from(table).delete().eq('id', id)
    expect(await stored(table, { id })).toBeNull()
  })
})

describe('lesson_flashcards: constraints', () => {
  it('keeps one position per lesson, at least 1', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    expect(await code(row(lessonId, 1))).toBeNull()
    expect(await code(row(lessonId, 1))).toBe('23505')
    expect(await code(row(lessonId, 0))).toBe('23514')
  })

  it('keeps the front to 1 to 200 characters and the back to 1 to 500', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const at = (position: number, front: string, back: string) => code({ ...row(lessonId, position), front, back })
    expect(await at(1, 'x'.repeat(200), 'y'.repeat(500))).toBeNull()
    expect(await at(2, '', 'y')).toBe('23514')
    expect(await at(3, 'x'.repeat(201), 'y')).toBe('23514')
    expect(await at(4, 'x', '')).toBe('23514')
    expect(await at(5, 'x', 'y'.repeat(501))).toBe('23514')
  })
})
