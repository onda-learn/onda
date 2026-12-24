import { beforeAll, describe, expect, it } from 'vitest'
import { sqlstates } from '@/server/sqlstates'
import { callers, insert, lessonTree, service, stored, update, type Callers, type Tree } from '@/tests/support/onda-db'

let c: Callers
beforeAll(async () => {
  c = await callers()
})

const remove = async (table: string, column: string, id: string) => {
  const { error } = await service.from(table).delete().eq(column, id)
  if (error) throw error
}

const choiceIds = async (t: Tree) =>
  ((await stored('quiz_questions', { id: t.questionId }))!.content as { choices: { id: string }[] }).choices.map(
    (x) => x.id,
  )

const broken: [string, (t: Tree) => Promise<unknown>][] = [
  ['neither a Video nor Slides', (t) => remove('lesson_activities', 'id', t.videoId)],
  ['no Quiz', (t) => remove('lesson_activities', 'id', t.quizId)],
  ['a Quiz without a question', (t) => remove('quiz_questions', 'id', t.questionId)],
  ['a question without a key', (t) => remove('quiz_question_keys', 'question_id', t.questionId)],
  [
    'a second question without a key',
    (t) =>
      insert('quiz_questions', {
        activity_id: t.quizId,
        lesson_id: t.lessonId,
        kind: 'single_choice',
        position: 2,
        content: { prompt: 'Again?', choices: [{ id: crypto.randomUUID(), text: 'Yes' }] },
      }),
  ],
  [
    'a key that names no existing choice',
    (t) =>
      update(
        'quiz_question_keys',
        { question_id: t.questionId },
        { key: { correct_choice_id: crypto.randomUUID(), explanations: {} } },
      ),
  ],
  [
    'a key that names two choices',
    async (t) => {
      const [first] = await choiceIds(t)
      await update(
        'quiz_questions',
        { id: t.questionId },
        { content: { prompt: 'Which?', choices: ['A', 'B'].map((text) => ({ id: first, text })) } },
      )
    },
  ],
]

describe.each(['member', 'admin'] as const)('share_lesson publication rules, %s author', (who) => {
  const share = async (t: Tree) => {
    const { data, error } = await c[who].client.rpc('share_lesson', { p_lesson: t.lessonId, p_version: 1 })
    return { data, code: error?.code ?? null }
  }
  const moved = () => (who === 'admin' ? 'published' : 'shared')

  it.each(broken)('refuses a draft with %s', async (_, breakIt) => {
    const t = await lessonTree({ authorId: c[who].id })
    await breakIt(t)
    expect((await share(t)).code).toBe(sqlstates.lessonNotPublishable)
    expect(await stored('lessons', { id: t.lessonId })).toMatchObject({ status: 'draft' })
  })

  it('moves a lesson with Slides in place of a Video', async () => {
    const t = await lessonTree({ authorId: c[who].id })
    await remove('lesson_activities', 'id', t.videoId)
    await insert('lesson_activities', {
      lesson_id: t.lessonId,
      kind: 'slides',
      position: 1,
      content: { slides: [{ id: crypto.randomUUID(), layout: 'title', title: 'Hello' }] },
    })
    expect(await share(t)).toEqual({ data: moved(), code: null })
  })
})
