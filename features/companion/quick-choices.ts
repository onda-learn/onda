// The quick choices on Mây's card, by step. A choice is a message the learner sends from the card (or an exit), so its reply joins the same thread.
export const MAX_HINTS = 2

export type Choice =
  | { kind: 'explain' | 'another' | 'resume' | 'alone' | 'rolePlay' | 'again' | 'end' }
  | { kind: 'hint'; n: 1 | 2 }
  // A role-play answer. Mây writes it, so the text travels with the choice.
  | { kind: 'reply'; text: string }

export type CardState =
  | { step: 'video'; asked: 'explain' | 'another' | null }
  | { step: 'quiz'; hints: number; checked: boolean }
  | { step: 'summary'; play: 'idle' | 'playing' | 'done'; replies?: string[] }

// Hint 1/2, then Hint 2/2, then none.
export const nextHint = (used: number): 1 | 2 | null => (used < MAX_HINTS ? ((used + 1) as 1 | 2) : null)

// At most two at a time. Before the learner checks, no choice reveals the answer: a hint is Mây's words, never the key.
export function quickChoices(s: CardState): Choice[] {
  if (s.step === 'video') {
    if (s.asked === null) return [{ kind: 'explain' }, { kind: 'another' }]
    return [{ kind: s.asked === 'explain' ? 'another' : 'explain' }, { kind: 'resume' }]
  }
  if (s.step === 'quiz') {
    if (s.checked) return []
    const n = nextHint(s.hints)
    return n ? [{ kind: 'hint', n }, { kind: 'alone' }] : [{ kind: 'alone' }]
  }
  if (s.play === 'idle') return [{ kind: 'rolePlay' }]
  if (s.play === 'playing') return (s.replies ?? []).slice(0, 2).map((text) => ({ kind: 'reply', text }))
  return [{ kind: 'again' }, { kind: 'end' }]
}
