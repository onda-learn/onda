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
const quizRow = (lessonId: string, position = 1) => ({
  id: crypto.randomUUID(),
  lesson_id: lessonId,
  kind: 'quiz',
  position,
})

// A member names only their own verified file, so the constraints are reached with one.
const ownVideo = async () =>
  (
    await insert('files', {
      purpose: 'video',
      filename: 'a.mp4',
      media_type: 'video/mp4',
      size_bytes: 10,
      status: 'verified',
      verified_at: new Date().toISOString(),
      created_by: c.member.id,
    })
  ).id as string

describe('lesson_activities: create', () => {
  it('lets only the author add an activity to a draft', async () => {
    const make = async () => {
      const row = quizRow(await draftLesson({ created_by: c.member.id }))
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('member'))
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
  it('follows its lesson: draft for its author, published for active members, deleted for no one', async () => {
    expect(await readers(c, table, { id: (await lessonTree({ authorId: c.member.id })).videoId })).toEqual(
      only('member'),
    )
    expect(
      await readers(c, table, { id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).videoId }),
    ).toEqual(activeMembers)
    expect(
      await readers(c, table, {
        id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id, deleted: true })).videoId,
      }),
    ).toEqual(only())
  })
})

describe('lesson_activities: update', () => {
  it('lets only the author change an activity of a draft', async () => {
    expect(
      await updaters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).quizId }), {
        position: 5,
      }),
    ).toEqual(only('member'))
  })

  it('refuses every change to an activity of a published lesson', async () => {
    const make = async () => ({ id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).videoId })
    expect(await updaters(c, table, make, { position: 7 })).toEqual(only())
    expect(
      await updaters(c, table, make, {
        content: { source: 'link', url: 'https://example.com/v.mp4', provider: 'mp4' },
      }),
    ).toEqual(only())
  })

  it('refuses a change to an activity of a deleted draft', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({ id: (await lessonTree({ authorId: c.member.id, deleted: true })).quizId }),
        { position: 8 },
      ),
    ).toEqual(only())
  })
})

describe('lesson_activities: delete', () => {
  it('lets only the author hard-delete an activity of a draft, with its questions and keys', async () => {
    expect(
      await deleters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).videoId })),
    ).toEqual(only('member'))
    const tree = await lessonTree({ authorId: c.member.id })
    await c.member.client.from(table).delete().eq('id', tree.quizId)
    expect(await stored('quiz_questions', { id: tree.questionId })).toBeNull()
    expect(await stored('quiz_question_keys', { question_id: tree.questionId })).toBeNull()
  })

  it('refuses deleting an activity of a published lesson', async () => {
    expect(
      await deleters(c, table, async () => ({
        id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).videoId,
      })),
    ).toEqual(only())
  })
})

describe('lesson_activities: constraints', () => {
  it('keeps positions unique within a lesson and at least 1', async () => {
    const tree = await lessonTree({ authorId: c.member.id })
    expect(await errorCode(c.member.client.from(table).insert(quizRow(tree.lessonId, 1)))).toBe('23505')
    expect(await errorCode(c.member.client.from(table).insert(quizRow(tree.lessonId, 0)))).toBe('23514')
    expect(await canInsert(c.member, table, quizRow(tree.lessonId, 3), { lesson_id: tree.lessonId, position: 3 })).toBe(
      true,
    )
  })

  it('checks position uniqueness at the end of the transaction, so a reorder can swap', async () => {
    const tree = await lessonTree({ authorId: c.member.id })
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
    const lessonId = await draftLesson({ created_by: c.member.id })
    expect(await errorCode(c.member.client.from(table).insert({ ...quizRow(lessonId), kind: 'reading' }))).toBe('23514')
    const { videoId } = await lessonTree({ authorId: c.member.id })
    const { error } = await service.from(table).update({ kind: 'quiz', content: {} }).eq('id', videoId)
    expect(error?.code).toBe('23514')
  })

  it('sets file_id and a transcript only on a video, also for Slides', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const slides = {
      lesson_id: lessonId,
      kind: 'slides',
      position: 1,
      content: { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'Hello' }] },
    }
    expect(
      await errorCode(
        c.member.client.from(table).insert({ ...slides, id: crypto.randomUUID(), file_id: await ownVideo() }),
      ),
    ).toBe('23514')
    expect(
      await errorCode(
        c.member.client
          .from(table)
          .insert({ ...slides, id: crypto.randomUUID(), transcript: [{ start: 0, text: 'x' }] }),
      ),
    ).toBe('23514')
  })

  it('sets file_id only on a video', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    const fileId = await ownVideo()
    expect(await errorCode(c.member.client.from(table).insert({ ...quizRow(lessonId), file_id: fileId }))).toBe('23514')
    const video = {
      id: crypto.randomUUID(),
      lesson_id: lessonId,
      kind: 'video',
      position: 2,
      file_id: fileId,
      content: { source: 'upload' },
    }
    expect(await canInsert(c.member, table, video, { id: video.id })).toBe(true)
  })

  it('keeps content a JSON object of at most 16 KiB', async () => {
    const lessonId = await draftLesson({ created_by: c.member.id })
    expect(await errorCode(c.member.client.from(table).insert({ ...quizRow(lessonId), content: [] }))).toBe('23514')
    expect(
      await errorCode(
        c.member.client.from(table).insert({ ...quizRow(lessonId, 2), content: { pad: 'x'.repeat(16 * 1024) } }),
      ),
    ).toBe('23514')
    const ok = { ...quizRow(lessonId, 3), kind: 'video', content: videoContent }
    expect(await canInsert(c.member, table, ok, { id: ok.id })).toBe(true)
  })

  it('defaults content to an empty object', async () => {
    const row = await insert(table, {
      lesson_id: await draftLesson({ created_by: c.member.id }),
      kind: 'quiz',
      position: 1,
    })
    expect(row.content).toEqual({})
  })
})
