import { describe, expect, it } from 'vitest'
import { MAX_HINTS, choiceMessage, nextHint, quickChoices } from '@/features/companion/quick-choices'

const kinds = (cs: { kind: string }[]) => cs.map((c) => c.kind)

describe('nextHint (E04-REQ-20)', () => {
  it('counts Hint 1/2, then Hint 2/2, then no hint', () => {
    expect([0, 1, 2, 3].map(nextHint)).toEqual([1, 2, null, null])
    expect(MAX_HINTS).toBe(2)
  })
})

describe('quickChoices', () => {
  it('offers an explanation and another example on the video, then a way back (E04-REQ-20)', () => {
    expect(kinds(quickChoices({ step: 'video', asked: null }))).toEqual(['explain', 'another'])
    expect(kinds(quickChoices({ step: 'video', asked: 'explain' }))).toEqual(['another', 'resume'])
    expect(kinds(quickChoices({ step: 'video', asked: 'another' }))).toEqual(['explain', 'resume'])
  })

  it('offers a hint until two are used, and always a way to answer alone', () => {
    expect(quickChoices({ step: 'quiz', hints: 0, checked: false })).toEqual([{ kind: 'hint', n: 1 }, { kind: 'alone' }])
    expect(quickChoices({ step: 'quiz', hints: 1, checked: false })).toEqual([{ kind: 'hint', n: 2 }, { kind: 'alone' }])
    expect(quickChoices({ step: 'quiz', hints: 2, checked: false })).toEqual([{ kind: 'alone' }])
  })

  it('offers no hint once the answer is checked', () => {
    expect(quickChoices({ step: 'quiz', hints: 0, checked: true })).toEqual([])
  })

  it('starts a role play, lets the learner pick a reply, then ends it', () => {
    expect(kinds(quickChoices({ step: 'summary', play: 'idle' }))).toEqual(['rolePlay'])
    expect(quickChoices({ step: 'summary', play: 'playing', replies: ['A', 'B', 'C'] })).toEqual([
      { kind: 'reply', text: 'A' },
      { kind: 'reply', text: 'B' },
    ])
    expect(kinds(quickChoices({ step: 'summary', play: 'done' }))).toEqual(['again', 'end'])
  })

  it('never offers more than two choices', () => {
    const all = [
      quickChoices({ step: 'video', asked: null }),
      quickChoices({ step: 'quiz', hints: 0, checked: false }),
      quickChoices({ step: 'summary', play: 'playing', replies: ['A', 'B', 'C'] }),
    ]
    for (const cs of all) expect(cs.length).toBeLessThanOrEqual(2)
  })
})

describe('choiceMessage (E04-REQ-20)', () => {
  it('turns a quick choice into one fixed English message and the choice name', () => {
    expect(choiceMessage({ kind: 'explain' })).toEqual({ text: 'Explain this part.', choice: 'explain' })
    expect(choiceMessage({ kind: 'hint', n: 2 })).toEqual({ text: 'Give me a hint.', choice: 'hint' })
    expect(choiceMessage({ kind: 'reply', text: 'Did you forget a point?' })).toEqual({ text: 'Did you forget a point?', choice: 'reply' })
  })

  it('sends nothing for a choice that only leaves Mây', () => {
    for (const kind of ['resume', 'alone', 'end'] as const) expect(choiceMessage({ kind })).toBeNull()
  })
})
