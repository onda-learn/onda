import { createHash } from 'node:crypto'

// `count` questions of one Quiz in random order. `draw` alone decides which, so nothing is stored and a reload repeats them.
// Each question is ranked by its own hash, so another Quiz in the same draw does not change this one.
export function drawQuestions<Q extends { id: string }>(questions: Q[], count: number, draw: string): Q[] {
  const rank = (id: string) => createHash('sha256').update(`${draw}:${id}`).digest('hex')
  return questions
    .map((question) => ({ question, rank: rank(question.id) }))
    .sort((a, b) => (a.rank < b.rank ? -1 : 1))
    .slice(0, count)
    .map(({ question }) => question)
}
