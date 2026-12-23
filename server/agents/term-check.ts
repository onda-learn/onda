import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TOPICS, type Topic } from './declined.ts'

// The term check of ADR-0022: a pure function over a text and a list of terms. It makes no model call and no database call.
// `accents_required` names terms whose form without accents is an ordinary phrase, such as "từ từ" (slowly) for "tự tử".
// They match only as written, so a learner who types plainly is not told they asked about self-harm.
export type Terms = Record<Topic, Record<string, string[]>> & { accents_required?: string[] }
type Term = { topic: Topic; language: string; words: string[]; exact: boolean }

// Read from the working directory, like the prompts: both processes start at the repository root.
const defaults = (): Terms =>
  JSON.parse(readFileSync(join(process.cwd(), 'server/agents/sensitive-terms.json'), 'utf8'))

const fold = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')

// A word is a run of letters, marks and digits. A format character, such as a zero-width space, stays inside it and is dropped.
const WORD = /[\p{L}\p{M}\p{N}\p{Cf}]+/gu
const wordsOf = (text: string) =>
  [...text.matchAll(WORD)].flatMap((m) => {
    const word = m[0]
      .normalize('NFC')
      .toLowerCase()
      .replace(/\p{Cf}/gu, '')
    return word ? [{ word, at: m.index }] : []
  })

export const compile = (terms: Terms): Term[] =>
  TOPICS.flatMap((topic) =>
    Object.entries(terms[topic] ?? {}).flatMap(([language, list]) =>
      list.map((term) => ({
        topic,
        language,
        words: wordsOf(term).map((w) => w.word),
        exact: (terms.accents_required ?? []).includes(term),
      })),
    ),
  )

let loaded: Term[] | undefined
const listed = () => (loaded ??= compile(defaults()))

// A text word meets a term word when they are equal, or when the learner left the accents off: a word that holds
// no accent matches the term word without its accents. A word with another accent never matches, so "từ từ" is not "tự tử".
// With `prefix`, the text word may be the start of the term word.
const meets = (word: string, term: string, exact: boolean, prefix = false) => {
  const hit = (a: string, b: string) => (prefix ? b.startsWith(a) : a === b)
  return hit(word, term) || (!exact && word === fold(word) && hit(word, fold(term)))
}

// The topic, and the language of the term, of the first listed term the text holds, as whole words.
export function findDeclined(text: string, terms: Term[] = listed()): { topic: Topic; language: string } | null {
  const words = wordsOf(text).map((w) => w.word)
  for (const { topic, language, words: term, exact } of terms) {
    for (let i = 0; i + term.length <= words.length; i++)
      if (term.every((t, j) => meets(words[i + j]!, t, exact))) return { topic, language }
  }
  return null
}

export const findTopic = (text: string, terms: Term[] = listed()): Topic | null =>
  findDeclined(text, terms)?.topic ?? null

// Where the tail of a text starts that could still become a term: the last words match the first words of a term, the
// last one possibly cut short. Text before this point is safe to send.
export function holdFrom(text: string, terms: Term[] = listed()): number {
  const words = wordsOf(text)
  const longest = Math.max(0, ...terms.map((t) => t.words.length))
  for (let i = Math.max(0, words.length - longest); i < words.length; i++) {
    const tail = words.slice(i)
    if (
      terms.some(
        ({ words: term, exact }) =>
          tail.length <= term.length && tail.every((w, j) => meets(w.word, term[j]!, exact, j === tail.length - 1)),
      )
    )
      return words[i]!.at
  }
  return text.length
}

// Passes text on as it arrives, never a part of a term. Each chunk is checked with all the text before it, and a tail
// that could still become a term waits for the next chunk. After a match nothing more is passed on.
export function guardStream(send: (text: string) => void, terms: Term[] = listed()) {
  let seen = ''
  let sent = 0
  let topic: Topic | null = null
  const release = (upTo: number) => {
    if (upTo > sent) send(seen.slice(sent, upTo))
    sent = Math.max(sent, upTo)
  }
  return {
    push(chunk: string) {
      if (topic) return
      seen += chunk
      topic = findTopic(seen, terms)
      if (!topic) release(holdFrom(seen, terms))
    },
    // The model has finished: what waited cannot become a term now.
    end() {
      if (!topic) release(seen.length)
    },
    topic: () => topic,
  }
}
