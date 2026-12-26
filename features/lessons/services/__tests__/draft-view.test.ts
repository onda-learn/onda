import { describe, expect, it } from 'vitest'
import { getDraftView } from '@/features/lessons/services/draft-view'

const question = (id: string, activity_id: string) => ({
  id,
  activity_id,
  content: {
    prompt: id,
    choices: [
      { id: crypto.randomUUID(), text: 'A' },
      { id: crypto.randomUUID(), text: 'B' },
    ],
  },
})

// Every filter returns the builder, and the builder resolves to the rows of its table.
const clientOf = (tables: Record<string, unknown>) => ({
  from: (table: string) => {
    const builder: object = new Proxy(
      {},
      {
        get: (_, key) =>
          key === 'then'
            ? (done: (r: unknown) => unknown) => done({ data: tables[table] ?? [], error: null })
            : () => builder,
      },
    )
    return builder
  },
})

describe('a draft that holds two quizzes', () => {
  it('shows the questions of the first one, which a save writes to', async () => {
    const client = clientOf({
      lessons: { id: 'l', title: 'T', goal: 'G', version: 1 },
      lesson_activities: [
        { id: 'first', kind: 'quiz', content: {} },
        { id: 'second', kind: 'quiz', content: {} },
      ],
      quiz_questions: [question('mine', 'first'), question('other', 'second')],
    })
    const view = await getDraftView(client as never, 'm', crypto.randomUUID(), {
      facts: async () => ({ success: true, data: [] }),
      urls: async () => ({}),
    })
    expect(view.success && view.data.questions.map((q) => q.prompt)).toEqual(['mine'])
  })
})
