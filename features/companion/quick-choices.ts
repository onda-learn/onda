// The quick choices on Mây's card, by step. A choice is a message the learner sends from the card (or an exit), so its reply joins the same thread.
export const MAX_HINTS = 2

export type Choice =
  | { kind: 'explain' | 'another' | 'resume' | 'keepReading' | 'alone' | 'rolePlay' | 'again' | 'end' }
  | { kind: 'hint'; n: 1 | 2 }

export type CardState =
  // `transcript`: the Video has text Mây can read. Without it, Mây offers nothing on the video.
  | { step: 'video'; asked: 'explain' | 'another' | null; transcript: boolean }
  // A slide is always text Mây can read.
  | { step: 'slides'; asked: 'explain' | 'another' | null }
  | { step: 'quiz'; hints: number; checked: boolean }
  | { step: 'summary'; play: 'idle' | 'playing' | 'done' }

// Hint 1/2, then Hint 2/2, then none.
export const nextHint = (used: number): 1 | 2 | null => (used < MAX_HINTS ? ((used + 1) as 1 | 2) : null)

// At most two at a time. Before the learner checks, no choice reveals the answer: a hint is Mây's words, never the key.
export function quickChoices(s: CardState): Choice[] {
  if (s.step === 'video') {
    if (!s.transcript) return []
    if (s.asked === null) return [{ kind: 'explain' }, { kind: 'another' }]
    return [{ kind: s.asked === 'explain' ? 'another' : 'explain' }, { kind: 'resume' }]
  }
  if (s.step === 'slides') {
    if (s.asked === null) return [{ kind: 'explain' }, { kind: 'another' }]
    return [{ kind: s.asked === 'explain' ? 'another' : 'explain' }, { kind: 'keepReading' }]
  }
  if (s.step === 'quiz') {
    if (s.checked) return []
    const n = nextHint(s.hints)
    return n ? [{ kind: 'hint', n }, { kind: 'alone' }] : [{ kind: 'alone' }]
  }
  if (s.play === 'idle') return [{ kind: 'rolePlay' }]
  // The role play runs in the full-screen conversation, so the card offers nothing while it plays.
  if (s.play === 'playing') return []
  return [{ kind: 'again' }, { kind: 'end' }]
}

// What a quick choice stores and sends to the model: one fixed English sentence, and the choice's name in `context.choice`.
// The learner never reads this text. The thread shows the choice's message key, so it follows the interface language.
// A choice that only leaves Mây sends nothing.
const SENTENCE = {
  explain: 'Explain this part.',
  another: 'Give me another example.',
  hint: 'Give me a hint.',
  rolePlay: 'Let us role-play.',
  again: 'Let us role-play again.',
} as const

export function choiceMessage(c: Choice): { text: string; choice: string } | null {
  return c.kind in SENTENCE ? { text: SENTENCE[c.kind as keyof typeof SENTENCE], choice: c.kind } : null
}

// The message key of a choice's label, in the `companion` group. A hint's label carries its number.
export const CHOICE_KEY = {
  explain: 'choiceExplain',
  another: 'choiceAnother',
  resume: 'choiceResume',
  keepReading: 'choiceKeepReading',
  alone: 'choiceAlone',
  rolePlay: 'choiceRolePlay',
  again: 'choiceAgain',
  end: 'choiceEnd',
} as const

// The skill a quick choice starts its run with, by the choice's name. A typed message starts none.
const ENTRY_SKILL: Record<string, string> = {
  explain: 'explain-passage',
  another: 'explain-passage',
  hint: 'guide-with-questions',
  rolePlay: 'role-play',
  again: 'role-play',
}
export const entrySkill = (choice: string | undefined) => (choice ? ENTRY_SKILL[choice] : undefined)
