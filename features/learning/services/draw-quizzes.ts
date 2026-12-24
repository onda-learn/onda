import { createHash } from 'node:crypto'

// Hashed per lesson rather than drawn from one sequence, so adding a lesson leaves the other picks as they are.
export function drawQuizzes<Q>(lessons: { id: string; quizzes: Q[] }[], draw: string): Q[] {
  return lessons.flatMap(({ id, quizzes }) => {
    if (quizzes.length === 0) return []
    const hash = createHash('sha256').update(`${draw}:${id}`).digest().readUInt32BE(0)
    return [quizzes[hash % quizzes.length]!]
  })
}
