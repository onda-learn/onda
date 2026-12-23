import { beforeAll, describe, expect, it } from 'vitest'
import {
  activeMembers,
  callers,
  canInsert,
  deleters,
  errorCode,
  inserters,
  lessonTree,
  only,
  questionContent,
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

const table = 'quiz_questions'
const questionRow = (quizId: string, lessonId: string, position = 2) => ({
  id: crypto.randomUUID(),
  activity_id: quizId,
  lesson_id: lessonId,
  kind: 'single_choice',
  position,
  content: questionContent(),
})

describe('quiz_questions: create', () => {
  it('lets only the author add a question to a draft', async () => {
    const make = async () => {
      const t = await lessonTree({ authorId: c.member.id })
      const row = questionRow(t.quizId, t.lessonId)
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make)).toEqual(only('member'))
  })

  it('refuses adding a question to a published lesson', async () => {
    const make = async () => {
      const t = await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })
      const row = questionRow(t.quizId, t.lessonId)
      return { row, key: { id: row.id } }
    }
    expect(await inserters(c, table, make)).toEqual(only())
  })
})

describe('quiz_questions: read', () => {
  it('follows its lesson: draft for its author, published for active members, deleted for no one', async () => {
    expect(await readers(c, table, { id: (await lessonTree({ authorId: c.member.id })).questionId })).toEqual(
      only('member'),
    )
    expect(
      await readers(c, table, {
        id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).questionId,
      }),
    ).toEqual(activeMembers)
    expect(
      await readers(c, table, {
        id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id, deleted: true })).questionId,
      }),
    ).toEqual(only())
  })
})

describe('quiz_questions: update', () => {
  it('lets only the author change a question of a draft', async () => {
    expect(
      await updaters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).questionId }), {
        position: 4,
      }),
    ).toEqual(only('member'))
  })

  it('refuses every change to a question of a published lesson', async () => {
    const make = async () => ({ id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).questionId })
    expect(await updaters(c, table, make, { content: questionContent() })).toEqual(only())
  })
})

describe('quiz_questions: delete', () => {
  it('lets only the author hard-delete a question of a draft, with its key', async () => {
    expect(
      await deleters(c, table, async () => ({ id: (await lessonTree({ authorId: c.member.id })).questionId })),
    ).toEqual(only('member'))
    const t = await lessonTree({ authorId: c.member.id })
    await c.member.client.from(table).delete().eq('id', t.questionId)
    expect(await stored('quiz_question_keys', { question_id: t.questionId })).toBeNull()
  })

  it('refuses deleting a question of a published lesson', async () => {
    expect(
      await deleters(c, table, async () => ({
        id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).questionId,
      })),
    ).toEqual(only())
  })
})

describe('quiz_questions: constraints', () => {
  it('keeps positions unique within a quiz and at least 1', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(await errorCode(c.member.client.from(table).insert(questionRow(t.quizId, t.lessonId, 1)))).toBe('23505')
    expect(await errorCode(c.member.client.from(table).insert(questionRow(t.quizId, t.lessonId, 0)))).toBe('23514')
  })

  it('requires (activity_id, lesson_id) to name one activity', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    const other = await lessonTree({ authorId: c.member.id })
    expect(await errorCode(c.member.client.from(table).insert(questionRow(t.quizId, other.lessonId)))).toBe('23503')
  })

  it('accepts only single_choice as kind, and never changes it', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(
      await errorCode(c.member.client.from(table).insert({ ...questionRow(t.quizId, t.lessonId), kind: 'free_text' })),
    ).toBe('23514')
    const { error } = await service.from(table).update({ kind: 'multiple_choice' }).eq('id', t.questionId)
    expect(error?.code).toBe('23514')
  })

  it('keeps content a JSON object of at most 32 KiB', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(
      await errorCode(c.member.client.from(table).insert({ ...questionRow(t.quizId, t.lessonId), content: 'text' })),
    ).toBe('23514')
    expect(
      await errorCode(
        c.member.client
          .from(table)
          .insert({ ...questionRow(t.quizId, t.lessonId, 3), content: { pad: 'x'.repeat(32 * 1024) } }),
      ),
    ).toBe('23514')
    const ok = { ...questionRow(t.quizId, t.lessonId, 4), content: { pad: 'x'.repeat(30 * 1024) } }
    expect(await canInsert(c.member, table, ok, { id: ok.id })).toBe(true)
  })
})
