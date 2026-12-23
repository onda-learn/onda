import postgres from 'postgres'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  canInsert,
  deleters,
  draftLesson,
  errorCode,
  inserters,
  insert,
  lessonTree,
  newFile,
  only,
  readers,
  service,
  stored,
  updaters,
  videoContent,
  type Callers,
} from '@/tests/support/onda-db'
import { localStack } from '@/tests/support/stack'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'lesson_activities'
const quizRow = (lessonId: string, position = 1) => ({ id: crypto.randomUUID(), lesson_id: lessonId, kind: 'quiz', position })

describe('lesson_activities: create', () => {
  it('lets only an active admin add an activity to a draft', async () => {
    const make = async () => {
      const row = quizRow(await draftLesson())
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('admin'))
  })

  it('refuses adding an activity to a published or deleted lesson', async () => {
    const make = (state: Parameters<typeof lessonTree>[0]) => async () => {
      const row = quizRow((await lessonTree(state)).lessonId, 9)
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make({ publishedBy: c.admin.id }))).toEqual(only())
    expect(await inserters(c, table, make({ deleted: true }))).toEqual(only())
  })
})

describe('lesson_activities: read', () => {
  it('follows its lesson: draft for admins, published for active members, deleted for no one', async () => {
    expect(await readers(c, table, { id: (await lessonTree()).videoId })).toEqual(only('admin'))
    expect(await readers(c, table, { id: (await lessonTree({ publishedBy: c.admin.id })).videoId })).toEqual(activeMembers)
    expect(await readers(c, table, { id: (await lessonTree({ publishedBy: c.admin.id, deleted: true })).videoId })).toEqual(only())
  })
})

describe('lesson_activities: update', () => {
  it('lets only an active admin change an activity of a draft', async () => {
    expect(await updaters(c, table, async () => ({ id: (await lessonTree()).quizId }), { position: 5 })).toEqual(only('admin'))
  })

  it('refuses every change to an activity of a published lesson', async () => {
    const make = async () => ({ id: (await lessonTree({ publishedBy: c.admin.id })).videoId })
    expect(await updaters(c, table, make, { position: 7 })).toEqual(only())
    expect(await updaters(c, table, make, { content: { source: 'link', url: 'https://example.com/v.mp4', provider: 'mp4' } })).toEqual(only())
  })

  it('refuses a change to an activity of a deleted draft', async () => {
    expect(await updaters(c, table, async () => ({ id: (await lessonTree({ deleted: true })).quizId }), { position: 8 })).toEqual(only())
  })
})

describe('lesson_activities: delete', () => {
  it('lets only an active admin hard-delete an activity of a draft, with its questions and keys', async () => {
    expect(await deleters(c, table, async () => ({ id: (await lessonTree()).videoId }))).toEqual(only('admin'))
    const tree = await lessonTree()
    await c.admin.client.from(table).delete().eq('id', tree.quizId)
    expect(await stored('quiz_questions', { id: tree.questionId })).toBeNull()
    expect(await stored('quiz_question_keys', { question_id: tree.questionId })).toBeNull()
  })

  it('refuses deleting an activity of a published lesson', async () => {
    expect(await deleters(c, table, async () => ({ id: (await lessonTree({ publishedBy: c.admin.id })).videoId }))).toEqual(only())
  })
})

describe('lesson_activities: constraints', () => {
  it('keeps positions unique within a lesson and at least 1', async () => {
    const tree = await lessonTree()
    expect(await errorCode(c.admin.client.from(table).insert(quizRow(tree.lessonId, 1)))).toBe('23505')
    expect(await errorCode(c.admin.client.from(table).insert(quizRow(tree.lessonId, 0)))).toBe('23514')
    expect(await canInsert(c.admin, table, quizRow(tree.lessonId, 3), { lesson_id: tree.lessonId, position: 3 })).toBe(true)
  })

  it('checks position uniqueness at the end of the transaction, so a reorder can swap', async () => {
    const tree = await lessonTree()
    const sql = postgres(localStack().dbUrl, { max: 1 })
    try {
      await sql.begin(async (tx) => {
        await tx`update public.lesson_activities set position = 2 where id = ${tree.videoId}`
        await tx`update public.lesson_activities set position = 1 where id = ${tree.quizId}`
      })
    } finally {
      await sql.end()
    }
    expect(await stored(table, { id: tree.videoId })).toMatchObject({ position: 2 })
  })

  it('accepts only video, slides or quiz as kind, and never changes it', async () => {
    const lessonId = await draftLesson()
    expect(await errorCode(c.admin.client.from(table).insert({ ...quizRow(lessonId), kind: 'reading' }))).toBe('23514')
    const { videoId } = await lessonTree()
    const { error } = await service.from(table).update({ kind: 'quiz', content: {} }).eq('id', videoId)
    expect(error?.code).toBe('23514')
  })

  it('keeps Slides to the slide shape, at every write', async () => {
    const lessonId = await draftLesson()
    const id = () => crypto.randomUUID()
    const deck = (slides: unknown[]) => ({ id: id(), lesson_id: lessonId, kind: 'slides', position: 1, content: { slides } })
    const title = () => ({ id: id(), layout: 'title', title: 'Hello' })
    const points = (n: number) => ({ id: id(), layout: 'points', title: 'Why', points: Array.from({ length: n }, (_, i) => `Point ${i}`) })
    const bad = [
      ['11 slides', Array.from({ length: 11 }, title)],
      ['no slide', []],
      ['an unknown layout', [{ id: id(), layout: 'gallery', title: 'x' }]],
      ['6 points', [points(6)]],
      ['a field of another layout', [{ ...title(), points: ['x'] }]],
      ['a blank title', [{ ...title(), title: ' ' }]],
      ['a title over 80 characters', [{ ...title(), title: 'x'.repeat(81) }]],
      ['an image slide with no image', [{ id: id(), layout: 'image' }]],
      ['a repeated slide id', [{ id: 'a0000000-0000-4000-8000-000000000000', layout: 'title', title: 'a' }, { id: 'a0000000-0000-4000-8000-000000000000', layout: 'title', title: 'b' }]],
    ] as const
    for (const [name, slides] of bad) expect(await errorCode(c.admin.client.from(table).insert(deck([...slides]))), name).toBe('23514')
    expect(await errorCode(c.admin.client.from(table).insert({ ...deck([title()]), content: { slides: [title()], extra: 1 } }))).toBe('23514')
    expect(await errorCode(c.admin.client.from(table).insert({ ...deck([title()]), content: {} }))).toBe('23514')
    const good = deck([
      title(),
      points(5),
      { id: id(), layout: 'image', image: { file_id: id(), alt: 'A chart' } },
      { id: id(), layout: 'quote', quote: 'Ask first.' },
      { id: id(), layout: 'comparison', left: { label: 'Closed', points: ['Yes or no'] }, right: { label: 'Open', points: ['A story'] } },
      { id: id(), layout: 'steps', title: 'Steps', steps: ['One', 'Two'] },
    ])
    expect(await canInsert(c.admin, table, good, { id: good.id })).toBe(true)
    // A change that breaks the shape is refused too.
    expect((await service.from(table).update({ content: { slides: [] } }).eq('id', good.id)).error?.code).toBe('23514')
  })

  it('sets file_id and a transcript only on a video, also for Slides', async () => {
    const lessonId = await draftLesson()
    const slides = { lesson_id: lessonId, kind: 'slides', position: 1, content: { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'Hello' }] } }
    expect(await errorCode(c.admin.client.from(table).insert({ ...slides, id: crypto.randomUUID(), file_id: await newFile('video') }))).toBe('23514')
    expect(await errorCode(c.admin.client.from(table).insert({ ...slides, id: crypto.randomUUID(), transcript: [{ start: 0, text: 'x' }] }))).toBe('23514')
  })

  it('sets file_id only on a video', async () => {
    const lessonId = await draftLesson()
    const fileId = await newFile('video')
    expect(await errorCode(c.admin.client.from(table).insert({ ...quizRow(lessonId), file_id: fileId }))).toBe('23514')
    const video = { id: crypto.randomUUID(), lesson_id: lessonId, kind: 'video', position: 2, file_id: fileId, content: { source: 'upload' } }
    expect(await canInsert(c.admin, table, video, { id: video.id })).toBe(true)
  })

  it('keeps content a JSON object of at most 16 KiB', async () => {
    const lessonId = await draftLesson()
    expect(await errorCode(c.admin.client.from(table).insert({ ...quizRow(lessonId), content: [] }))).toBe('23514')
    expect(await errorCode(c.admin.client.from(table).insert({ ...quizRow(lessonId, 2), content: { pad: 'x'.repeat(16 * 1024) } }))).toBe('23514')
    const ok = { ...quizRow(lessonId, 3), kind: 'video', content: videoContent }
    expect(await canInsert(c.admin, table, ok, { id: ok.id })).toBe(true)
  })

  it('defaults content to an empty object', async () => {
    const row = await insert(table, { lesson_id: await draftLesson(), kind: 'quiz', position: 1 })
    expect(row.content).toEqual({})
  })
})
