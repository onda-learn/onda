import { describe, expect, it } from 'vitest'
import { draftTools } from '../draft-tools.ts'
import type { BodyContext } from '../tool.ts'

const question = (activity_id: string, prompt: string) => ({
  activity_id,
  content: { prompt, choices: [] },
  key: null,
})

const rows: Record<string, unknown[]> = {
  lessons: [{ version: 1, title: 'T', goal: 'G' }],
  lesson_activities: [
    { id: 'first', kind: 'quiz', content: {} },
    { id: 'second', kind: 'quiz', content: {} },
  ],
  quiz_questions: [question('first', 'mine'), question('second', 'other')],
}
const tx = async (sql: TemplateStringsArray) => rows[/from public\.(\w+)/.exec(sql.join('?'))![1]!] ?? []

describe('read_draft of a draft that holds two quizzes', () => {
  it('reads the questions of the first one, which a save writes to', async () => {
    const ctx = {
      conversation: { lessonId: 'l' },
      member: { id: 'm' },
      db: (run: (t: typeof tx) => unknown) => run(tx),
    }
    const read = draftTools.find((t) => t.key === 'read_draft')!
    const result = (await read.run({} as never, ctx as unknown as BodyContext)) as { questions: { prompt: string }[] }
    expect(result.questions.map((q) => q.prompt)).toEqual(['mine'])
  })
})
