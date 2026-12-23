import { beforeAll, describe, expect, it } from 'vitest'
import {
  callers,
  deleters,
  errorCode,
  insert,
  inserters,
  lessonTree,
  only,
  publish,
  questionContent,
  readers,
  updaters,
  type Callers,
} from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const table = 'quiz_question_keys'
const keyValue = { correct_choice_id: crypto.randomUUID(), explanations: {} }

// A draft question without a key, so a caller can add one.
async function keylessQuestion(state: { publishedBy?: string } = {}) {
  const t = await lessonTree({ authorId: c.member.id })
  const q = await insert('quiz_questions', {
    activity_id: t.quizId,
    lesson_id: t.lessonId,
    kind: 'single_choice',
    position: 2,
    content: questionContent(),
  })
  if (state.publishedBy) await publish(t.lessonId, state.publishedBy)
  return { questionId: q.id as string, lessonId: t.lessonId }
}

describe('quiz_question_keys: create', () => {
  it('lets only the author add a key to a draft question', async () => {
    const make = async () => {
      const q = await keylessQuestion()
      return {
        row: { question_id: q.questionId, lesson_id: q.lessonId, key: keyValue },
        key: { question_id: q.questionId },
      }
    }
    expect(await inserters(c, table, make)).toEqual(only('member'))
  })

  it('refuses adding a key to a question of a published lesson', async () => {
    const make = async () => {
      const q = await keylessQuestion({ publishedBy: c.admin.id })
      return {
        row: { question_id: q.questionId, lesson_id: q.lessonId, key: keyValue },
        key: { question_id: q.questionId },
      }
    }
    expect(await inserters(c, table, make)).toEqual(only())
  })
})

describe('quiz_question_keys: read', () => {
  it('shows a key to its author in every status, to an admin once shared or published, and to no one else', async () => {
    const key = async (state: Parameters<typeof lessonTree>[0]) => ({
      question_id: (await lessonTree({ authorId: c.member.id, ...state })).questionId,
    })
    expect(await readers(c, table, await key({}))).toEqual(only('member'))
    expect(await readers(c, table, await key({ shared: true }))).toEqual(only('member', 'admin'))
    expect(await readers(c, table, await key({ publishedBy: c.admin.id }))).toEqual(only('member', 'admin'))
    expect(await readers(c, table, await key({ deleted: true }))).toEqual(only())
  })
})

describe('quiz_question_keys: update', () => {
  it('lets only the author change a key of a draft', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({ question_id: (await lessonTree({ authorId: c.member.id })).questionId }),
        { key: keyValue },
      ),
    ).toEqual(only('member'))
  })

  it('refuses every change to a key of a published lesson', async () => {
    expect(
      await updaters(
        c,
        table,
        async () => ({
          question_id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).questionId,
        }),
        { key: keyValue },
      ),
    ).toEqual(only())
  })
})

describe('quiz_question_keys: delete', () => {
  it('lets only the author hard-delete a key of a draft', async () => {
    expect(
      await deleters(c, table, async () => ({ question_id: (await lessonTree({ authorId: c.member.id })).questionId })),
    ).toEqual(only('member'))
  })

  it('refuses deleting a key of a published lesson', async () => {
    expect(
      await deleters(c, table, async () => ({
        question_id: (await lessonTree({ authorId: c.member.id, publishedBy: c.admin.id })).questionId,
      })),
    ).toEqual(only())
  })
})

describe('quiz_question_keys: constraints', () => {
  it('requires (question_id, lesson_id) to name one question', async () => {
    const q = await keylessQuestion()
    const other = await lessonTree({ authorId: c.member.id })
    expect(
      await errorCode(
        c.member.client.from(table).insert({ question_id: q.questionId, lesson_id: other.lessonId, key: keyValue }),
      ),
    ).toBe('23503')
  })

  it('holds one key per question', async () => {
    const t = await lessonTree({ authorId: c.member.id })
    expect(
      await errorCode(
        c.member.client.from(table).insert({ question_id: t.questionId, lesson_id: t.lessonId, key: keyValue }),
      ),
    ).toBe('23505')
  })

  it('keeps key a JSON object of at most 32 KiB', async () => {
    const q = await keylessQuestion()
    expect(
      await errorCode(
        c.member.client.from(table).insert({ question_id: q.questionId, lesson_id: q.lessonId, key: [1] }),
      ),
    ).toBe('23514')
    expect(
      await errorCode(
        c.member.client
          .from(table)
          .insert({ question_id: q.questionId, lesson_id: q.lessonId, key: { pad: 'x'.repeat(32 * 1024) } }),
      ),
    ).toBe('23514')
  })
})
