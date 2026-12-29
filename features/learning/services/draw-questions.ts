import { createHash } from 'node:crypto'

// Each item is ranked by its own hash, so another Quiz in the same draw does not change this one.
function inDrawOrder<T extends { id: string }>(items: T[], draw: string): T[] {
  const rank = (id: string) => createHash('sha256').update(`${draw}:${id}`).digest('hex')
  return items
    .map((item) => ({ item, rank: rank(item.id) }))
    .sort((a, b) => (a.rank < b.rank ? -1 : 1))
    .map(({ item }) => item)
}

// `count` questions of one Quiz in random order, each with its choices in random order. `draw` alone decides both, so
// nothing is stored and a reload repeats them.
export function drawQuestions<Q extends { id: string; choices: { id: string }[] }>(
  questions: Q[],
  count: number,
  draw: string,
): Q[] {
  return inDrawOrder(questions, draw)
    .slice(0, count)
    .map((question) => ({ ...question, choices: inDrawOrder(question.choices, draw) }))
}
