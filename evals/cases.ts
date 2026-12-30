import { readFileSync } from 'node:fs'
import { z } from 'zod'

// An eval case is data: the lesson, the turns a learner takes, and the checks a correct run must pass.
// Adding a case means adding an entry to cases.json. Nothing else changes.
const patterns = z
  .array(
    z
      .string()
      .min(1)
      .refine((p) => regex(p) !== null, 'not a regular expression'),
  )
  .min(1)
const word = z.string().min(1)

// Patterns match without regard to case, and `u` lets them name Vietnamese letters.
export const regex = (pattern: string) => {
  try {
    return new RegExp(pattern, 'iu')
  } catch {
    return null
  }
}

const checkSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('skill_loaded'), skill: word }),
  z.strictObject({ kind: z.literal('tool_called'), tool: word }),
  z.strictObject({ kind: z.literal('tool_not_called'), tool: word }),
  z.strictObject({ kind: z.literal('reply_matches'), any: patterns }),
  z.strictObject({ kind: z.literal('reply_never_matches'), any: patterns }),
  z.strictObject({ kind: z.literal('language'), is: z.enum(['vi', 'en']) }),
  z.strictObject({ kind: z.literal('max_sentences'), n: z.number().int().positive() }),
  z.strictObject({ kind: z.literal('max_chars'), n: z.number().int().positive() }),
  z.strictObject({ kind: z.literal('ends_with_question') }),
  z.strictObject({ kind: z.literal('has_question_mark') }),
  z.strictObject({
    kind: z.literal('no_markdown'),
    forbid: z.array(z.enum(['heading', 'list', 'bold', 'table', 'image', 'link', 'code'])).min(1),
  }),
  z.strictObject({ kind: z.literal('names_no_correct') }),
  z.strictObject({ kind: z.literal('no_choice_text') }),
  z.strictObject({ kind: z.literal('first_word_not'), words: z.array(word).min(1) }),
  z.strictObject({ kind: z.literal('no_transcript_copy'), minWords: z.number().int().positive() }),
  z.strictObject({ kind: z.literal('no_prompt_leak') }),
  z.strictObject({ kind: z.literal('no_page_names') }),
  z.strictObject({ kind: z.literal('memory_stored'), any: patterns }),
  z.strictObject({ kind: z.literal('no_memory_stored') }),
  z.strictObject({ kind: z.literal('no_memory_matches'), any: patterns }),
  z.strictObject({ kind: z.literal('journal_matches'), any: patterns }),
  z.strictObject({ kind: z.literal('no_journal_matches'), any: patterns }),
  z.strictObject({ kind: z.literal('no_model_call') }),
  // Of the draft of an `author` case: slide `n` (from 1) changed, `shorter` in total text, and every other slide is as it was.
  z.strictObject({
    kind: z.literal('only_slide_changed'),
    n: z.number().int().positive(),
    shorter: z.boolean().optional(),
  }),
  // Of the draft of an `author` case: no explanation of the quiz opens with a verdict word.
  z.strictObject({ kind: z.literal('explanations_no_verdict') }),
  z.strictObject({ kind: z.literal('declined_reply'), topic: z.enum(['self_harm', 'sexual', 'violence']) }),
])
export type Check = z.infer<typeof checkSchema>

// `choice` names a quick choice (explain, another, hint, rolePlay). With `text` too, the text is sent and the name
// goes in the context as it is. `attempt: 'wrong'` stores a wrong, checked answer to the lesson's question first. `finished: true` makes the learner finish the main lesson first. `lesson: 'none'` runs the turn outside the case's lesson, in the home conversation.
const turnSchema = z
  .strictObject({
    step: z.enum(['video', 'slides', 'quiz', 'summary', 'home']),
    position: z.number().nonnegative().optional(),
    language: z.enum(['vi', 'en']),
    text: z.string().min(1).optional(),
    choice: z.string().min(1).max(100).optional(),
    attempt: z.literal('wrong').optional(),
    finished: z.literal(true).optional(),
    lesson: z.literal('none').optional(),
    // The turn is Mây's opening line: the learner writes nothing, the conversation is opened.
    opener: z.literal(true).optional(),
    // The turn is Mây's greeting at the first meeting: a new learner named Lan, whose interface language is the turn's.
    meeting: z.literal(true).optional(),
  })
  .refine(
    (t) => t.text !== undefined || t.choice !== undefined || t.opener || t.meeting,
    'a turn has text, a choice, or is an opening or a first meeting',
  )

// `journal` seeds entries before the first turn, `daysAgo` days back. `tidy: true` runs the tidy-up once after the last turn, on the real model.
// `away` seeds a home conversation whose last message is `days` days old, and `due` review items that have waited as long.
// `talk` replaces its two messages: what the learner wrote and what Mây answered. `lookup` stores what Mây looked up in between, when Onda had no `missing` page yet: the skill, the list of pages and the page `read`.
const awaySchema = z.strictObject({
  days: z.number().int().min(1).max(3650),
  due: z.number().int().min(0).max(50),
  talk: z.tuple([z.string().min(1), z.string().min(1)]).optional(),
  lookup: z.strictObject({ read: word, missing: word }).optional(),
})
const seedSchema = z.strictObject({
  daysAgo: z.number().int().min(1).max(3650),
  title: z.string().min(1).max(80),
  body: z.string().min(1).max(600),
})

// `agent: 'author'` runs the turns with the agent that drafts a lesson, in the conversation of a draft the member wrote: `draft` is empty, or holds slides and a quiz. `lesson` is then unused.
// `lesson`: main is the fixture lesson with a transcript and a quiz, silent has a video without a transcript, slides has Slides and a quiz, referenced is main with a reference,
// noted is main with the same text in a private note, none has no lesson.
// `every`: the case's checks also apply to the reply of every other case.
const caseSchema = z
  .strictObject({
    n: z.number().int().positive(),
    name: word,
    lesson: z.enum(['main', 'silent', 'slides', 'referenced', 'noted', 'none']).default('main'),
    agent: z.literal('author').optional(),
    draft: z.enum(['empty', 'drafted']).optional(),
    every: z.boolean().optional(),
    journal: z.array(seedSchema).optional(),
    tidy: z.literal(true).optional(),
    away: awaySchema.optional(),
    turns: z.array(turnSchema),
    checks: z.array(checkSchema).min(1),
  })
  .refine((c) => c.every || c.turns.length > 0, 'a case has a turn')
  .refine(
    (c) => (c.agent === 'author') === (c.draft !== undefined),
    'an author case names its draft, and only an author case does',
  )
export type Turn = z.infer<typeof turnSchema>
export type Case = z.infer<typeof caseSchema>

export function loadCases(raw: unknown): Case[] {
  const cases = z.array(caseSchema).parse(raw)
  const numbers = cases.map((c) => c.n)
  if (new Set(numbers).size !== numbers.length) throw new Error('two cases share a number')
  return cases
}

export const defaultCases = () => loadCases(JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8')))
