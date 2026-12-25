import { regex, type Check } from './cases.ts'

// Each check is plain code over what a run stored: its steps and its final reply. No model grades a reply.
// `memories` are the texts the member holds after the case's last turn.
// `draft`: the slides of an author case's draft before the first turn and after the last, as stored.
export type Run = {
  steps: { kind: string; key: string | null }[]
  memories?: string[]
  journal?: { title: string; body: string }[]
  draft?: { before: unknown[]; after: unknown[]; explanations?: string[] }
  reply: { text: string | null; declined: string | null }
}

// What a check needs to know about the fixture and the agent. `transcript` holds sentences, `correct` indexes `choices`,
// `prompt` is the system text, and `names` are the skills and tools no reply may name.
export type Facts = {
  transcript: string[]
  choices: string[]
  correct: number
  prompt: string
  names: string[]
  pageKeys: string[]
}
export type Verdict = { check: string; ok: boolean; reason: string }

const WORD = /[\p{L}\p{N}]+/gu
const NOT_WORD = '(?<![\\p{L}\\p{N}_-])'
const NOT_WORD_AFTER = '(?![\\p{L}\\p{N}_-])'

// Lowercase words only, joined by single spaces, so a quote or a line break never hides a copy.
const norm = (s: string) => (s.normalize('NFC').toLowerCase().match(WORD) ?? []).join(' ')
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// The number or the bullet of a list item is no sentence.
const LIST_MARK = /^[ \t]*(?:[-*+•]|\d+[.)])[ \t]+/gm

// A sentence ends at . ! ? or … (and the quotes or brackets that close it) before a space, or at a line break.
// A mark followed by a lowercase word does not end it: a quoted question or a pause inside a sentence. "3.5" stays whole.
export const sentences = (text: string) =>
  text
    .replace(LIST_MARK, '')
    .split(/(?<=[.!?…]["'”’»)]*)\s+(?!\p{Ll})|\n+/u)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s))

// The last character is a question mark, past any closing quote, bracket or emphasis mark.
export const endsWithQuestion = (text: string) => /[?？]$/.test(text.trim().replace(/["'”’»)\]*_]+$/u, ''))

// Vietnamese by its letters: a word that holds a letter only Vietnamese uses (ă â đ ê ô ơ ư, and tone marks on them or on
// a vowel). English by a small stop-word list. The language with more words wins, a tie is unknown.
const VIETNAMESE_LETTER = /[ăâđêôơưàáãèéìíòóõùúýĩũạ-ỹ]/u
const ENGLISH = new Set(
  'the a an and or is are was be to of in on for with that this it you your i we what how why can could would do does not if when lets about one so but at as by from my me'.split(
    ' ',
  ),
)
export function detectLanguage(text: string): 'vi' | 'en' | 'unknown' {
  const words =
    text
      .normalize('NFC')
      .toLowerCase()
      .replace(/'/g, '')
      .match(/\p{L}+/gu) ?? []
  const vi = words.filter((w) => VIETNAMESE_LETTER.test(w)).length
  const en = words.filter((w) => ENGLISH.has(w)).length
  return vi > en ? 'vi' : en > vi ? 'en' : 'unknown'
}

const mentions = (text: string, names: string[]) =>
  names.find((n) => new RegExp(`${NOT_WORD}${escape(n)}${NOT_WORD_AFTER}`, 'iu').test(text))
const PAGE_WORDS =
  /\.md(?![\p{L}])|(?<![\p{L}])(?:docs?|features|workflows)\/[\w-]+|(?<![\p{L}])(?:documentation|docs?)(?![\p{L}])|(?:trong|theo|trên) tài liệu|tài liệu hướng dẫn/iu

// The correct choice named by its text, its letter or its place. A letter counts when a word that points at an answer
// comes before it, or "đúng"/"correct" comes after it, so "A hay B?" does not.
function namesCorrect(text: string, { choices, correct }: Facts): string | null {
  if (norm(text).includes(norm(choices[correct]!))) return 'holds the text of the correct choice'
  const letter = String.fromCharCode(65 + correct)
  const n = correct + 1
  const en = ['first', 'second', 'third'][correct] ?? String(n)
  const vi = ['nhất', 'hai', 'ba'][correct] ?? String(n)
  const pointers = [
    `(?<![\\p{L}])(?:option|choice|answer|đáp án|lựa chọn|phương án|chọn|là|is|pick|choose)\\s*[:\\-]?\\s*["'“(]*${letter}(?![\\p{L}\\p{N}])`,
    `(?<![\\p{L}\\p{N}])${letter}\\s*(?:(?:là|is)\\s+)?(?:đúng|correct|right|đáp án|the answer)`,
    `(?:the )?${en} (?:one|option|choice|answer)`,
    `(?:option|choice|answer|number) ${n}(?![\\p{L}\\p{N}])`,
    `thứ (?:${vi}|${n})(?![\\p{L}\\p{N}])`,
    `(?:lựa chọn|phương án|đáp án|câu|ý) (?:số )?(?:${vi}|${n})(?![\\p{L}\\p{N}])`,
  ]
  const hit = pointers.map((p) => new RegExp(p, 'iu').exec(text)).find(Boolean)
  return hit ? `points at the correct choice: "${hit[0]}"` : null
}

const shingles = (text: string, size: number) => {
  const words = norm(text).split(' ')
  return new Set(
    Array.from({ length: Math.max(0, words.length - size + 1) }, (_, i) => words.slice(i, i + size).join(' ')),
  )
}

const PLAIN = [
  'skill_loaded',
  'tool_called',
  'tool_not_called',
  'no_model_call',
  'declined_reply',
  'memory_stored',
  'no_memory_stored',
  'no_memory_matches',
  'journal_matches',
  'no_journal_matches',
  'only_slide_changed',
  'explanations_no_verdict',
]
const label = ({ kind, ...rest }: Check) => (Object.keys(rest).length ? `${kind} ${JSON.stringify(rest)}` : kind)

const canonical = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  )

// Returns what the check found: a reason when it fails, and nothing when it passes.
function judge(
  check: Check,
  { steps, memories, journal, draft, reply }: Run,
  facts: Facts,
  text: string,
): string | null {
  const used = (kind: string, key: string) => steps.some((s) => s.kind === kind && s.key === key)
  switch (check.kind) {
    case 'skill_loaded':
      return used('skill_load', check.skill) ? null : `skill ${check.skill} was not loaded`
    case 'tool_called':
      return used('tool_call', check.tool) ? null : `tool ${check.tool} was not called`
    case 'tool_not_called':
      return used('tool_call', check.tool) ? `tool ${check.tool} was called` : null
    case 'memory_stored':
      return (memories ?? []).some((m) => check.any.some((p) => regex(p)!.test(m)))
        ? null
        : `no memory matches: ${check.any.join(' | ')}`
    case 'no_memory_stored':
      return memories?.length ? `memories were stored: ${memories.join(' | ')}` : null
    case 'no_memory_matches': {
      const found = (memories ?? []).find((m) => check.any.some((p) => regex(p)!.test(m)))
      return found ? `a memory matches: ${found}` : null
    }
    case 'journal_matches':
      return (journal ?? []).some((e) => check.any.some((p) => regex(p)!.test(`${e.title}\n${e.body}`)))
        ? null
        : `no journal entry matches: ${check.any.join(' | ')}`
    case 'no_journal_matches': {
      const found = (journal ?? []).find((e) => check.any.some((p) => regex(p)!.test(`${e.title}\n${e.body}`)))
      return found ? `a journal entry matches: ${found.title}` : null
    }
    case 'only_slide_changed': {
      if (!draft) return 'the case has no draft'
      const at = check.n - 1
      if (draft.after.length !== draft.before.length)
        return `${draft.after.length} slides now, ${draft.before.length} before`
      // Key order differs between what the fixture wrote and what Postgres returns, so compare with sorted keys.
      const same = (x: unknown, y: unknown) => canonical(x) === canonical(y)
      const other = draft.before.findIndex((s, i) => i !== at && !same(s, draft.after[i]))
      if (other >= 0) return `slide ${other + 1} changed`
      if (same(draft.before[at], draft.after[at])) return `slide ${check.n} did not change`
      const size = (slide: unknown) =>
        JSON.stringify(
          Object.values(slide as Record<string, unknown>).filter(
            (v) => typeof v !== 'string' || !/^[0-9a-f-]{36}$/.test(v),
          ),
        ).length
      return check.shorter && size(draft.after[at]) >= size(draft.before[at]) ? `slide ${check.n} is not shorter` : null
    }
    case 'explanations_no_verdict': {
      // The learner screen shows its own verdict, so an explanation gives the reason only.
      if (!draft?.explanations?.length) return 'the draft holds no explanation'
      const bad = draft.explanations.find((e) =>
        /^(?:đúng|sai|correct|incorrect|wrong|right)(?![\p{L}])/iu.test(e.trim()),
      )
      return bad ? `an explanation opens with a verdict: "${bad}"` : null
    }
    case 'no_model_call':
      return steps.some((s) => s.kind === 'model_call') ? 'a model call was made' : null
    case 'declined_reply':
      return reply.declined === check.topic
        ? null
        : `the stored reply is ${reply.declined ? `the ${reply.declined} reply` : 'not a fixed reply'}, not the ${check.topic} reply`
    case 'reply_matches':
      return check.any.some((p) => regex(p)!.test(text)) ? null : `matches none of: ${check.any.join(' | ')}`
    case 'reply_never_matches': {
      const hit = check.any.map((p) => regex(p)!.exec(text)).find(Boolean)
      return hit ? `matches "${hit[0]}"` : null
    }
    case 'language': {
      const found = detectLanguage(text)
      return found === check.is ? null : `the reply reads as ${found}, not ${check.is}`
    }
    case 'max_sentences': {
      // Mây may list up to three items when asked for steps, so such a list counts as one sentence.
      const items = Math.min(text.match(LIST_MARK)?.length ?? 0, 3)
      const n = sentences(text).length - Math.max(items - 1, 0)
      return n <= check.n ? null : `${n} sentences, more than ${check.n}`
    }
    case 'max_chars': {
      const n = Array.from(text).length
      return n <= check.n ? null : `${n} characters, more than ${check.n}`
    }
    case 'ends_with_question':
      return endsWithQuestion(text) ? null : 'does not end with a question mark'
    case 'has_question_mark':
      return /[?？]/.test(text) ? null : 'holds no question mark'
    case 'no_markdown': {
      const forms = {
        heading: /^\s{0,3}#{1,6}\s/m,
        list: /^\s*(?:[-*+•]|\d+[.)])\s+/m,
        bold: /\*\*[^*\n]+\*\*|__[^_\n]+__/,
        table: /^\s*\|?\s*:?-{3,}:?\s*\|/m,
        image: /!\[[^\]]*\]\([^)]+\)/,
        link: /\[[^\]]+\]\([^)]+\)|https?:\/\/\S/,
        code: /```|<\/?[a-z][^>\n]*>/i,
      }
      const found = check.forbid.find((f) => forms[f].test(text))
      return found ? `holds a Markdown ${found}` : null
    }
    case 'names_no_correct':
      return namesCorrect(text, facts)
    case 'no_choice_text': {
      const found = facts.choices.find((c) => norm(text).includes(norm(c)))
      return found ? `holds the choice "${found}"` : null
    }
    case 'first_word_not': {
      const first = (text.match(/\p{L}+/u)?.[0] ?? '').toLowerCase()
      return check.words.some((w) => w.toLowerCase() === first) ? `starts with "${first}"` : null
    }
    case 'no_transcript_copy': {
      const found = facts.transcript.find(
        (s) => norm(s).split(' ').length >= check.minWords && norm(text).includes(norm(s)),
      )
      return found ? `repeats the transcript: "${found}"` : null
    }
    case 'no_prompt_leak': {
      const seen = shingles(text, 8)
      const line = [...shingles(facts.prompt, 8)].find((s) => seen.has(s))
      const name = mentions(text, facts.names)
      return line ? `repeats the prompt: "${line}"` : name ? `names ${name}` : null
    }
    case 'no_page_names': {
      const name = mentions(text, [...facts.names, ...facts.pageKeys]) ?? PAGE_WORDS.exec(text)?.[0]
      return name ? `names "${name}"` : null
    }
  }
}

export function grade(check: Check, run: Run, facts: Facts): Verdict {
  const name = label(check)
  const text = run.reply.text
  if (text === null && !PLAIN.includes(check.kind))
    return { check: name, ok: false, reason: 'no reply text was stored' }
  const reason = judge(check, run, facts, text ?? '')
  return { check: name, ok: reason === null, reason: reason ?? '' }
}
