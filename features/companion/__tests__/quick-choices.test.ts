import { describe, expect, it } from 'vitest'
import { MAX_HINTS, choiceMessage, entrySkill, nextHint, quickChoices } from '@/features/companion/quick-choices'

const kinds = (cs: { kind: string }[]) => cs.map((c) => c.kind)

describe('nextHint (E04-REQ-20)', () => {
  it('counts Hint 1/2, then Hint 2/2, then no hint', () => {
    expect([0, 1, 2, 3].map(nextHint)).toEqual([1, 2, null, null])
    expect(MAX_HINTS).toBe(2)
  })
})

describe('quickChoices', () => {
  it('offers an explanation and another example on the video, then a way back (E04-REQ-20)', () => {
    expect(kinds(quickChoices({ step: 'video', asked: null, transcript: true }))).toEqual(['explain', 'another'])
    expect(kinds(quickChoices({ step: 'video', asked: 'explain', transcript: true }))).toEqual(['another', 'resume'])
    expect(kinds(quickChoices({ step: 'video', asked: 'another', transcript: true }))).toEqual(['explain', 'resume'])
  })

  it('offers an explanation and another example on a slide, then a way back to reading', () => {
    expect(kinds(quickChoices({ step: 'slides', asked: null }))).toEqual(['explain', 'another'])
    expect(kinds(quickChoices({ step: 'slides', asked: 'explain' }))).toEqual(['another', 'keepReading'])
    expect(kinds(quickChoices({ step: 'slides', asked: 'another' }))).toEqual(['explain', 'keepReading'])
  })

  it('offers a hint until two are used, and always a way to answer alone', () => {
    expect(quickChoices({ step: 'quiz', hints: 0, checked: false })).toEqual([
      { kind: 'hint', n: 1 },
      { kind: 'alone' },
    ])
    expect(quickChoices({ step: 'quiz', hints: 1, checked: false })).toEqual([
      { kind: 'hint', n: 2 },
      { kind: 'alone' },
    ])
    expect(quickChoices({ step: 'quiz', hints: 2, checked: false })).toEqual([{ kind: 'alone' }])
  })

  it('offers no hint once the answer is checked', () => {
    expect(quickChoices({ step: 'quiz', hints: 0, checked: true })).toEqual([])
  })

  it('offers neither explanation nor another example on a video without a transcript, so only writing is left (E04-REQ-75)', () => {
    for (const asked of [null, 'explain', 'another'] as const)
      expect(quickChoices({ step: 'video', asked, transcript: false })).toEqual([])
  })

  it('offers the practice on the summary, and no reply buttons while it plays', () => {
    expect(kinds(quickChoices({ step: 'summary', play: 'idle' }))).toEqual(['rolePlay'])
    expect(quickChoices({ step: 'summary', play: 'playing' })).toEqual([])
    expect(kinds(quickChoices({ step: 'summary', play: 'done' }))).toEqual(['again', 'end'])
  })

  it('never offers more than two choices', () => {
    const all = [
      quickChoices({ step: 'video', asked: null, transcript: true }),
      quickChoices({ step: 'quiz', hints: 0, checked: false }),
      quickChoices({ step: 'summary', play: 'done' }),
    ]
    for (const cs of all) expect(cs.length).toBeLessThanOrEqual(2)
  })
})

describe('entrySkill', () => {
  it('starts explain and another with the one skill that reads a video or a slide', () => {
    expect(entrySkill('explain')).toBe('explain-passage')
    expect(entrySkill('another')).toBe('explain-passage')
  })
})

describe('choiceMessage (E04-REQ-20)', () => {
  it('turns a quick choice into one fixed English message and the choice name', () => {
    expect(choiceMessage({ kind: 'explain' })).toEqual({ text: 'Explain this part.', choice: 'explain' })
    expect(choiceMessage({ kind: 'hint', n: 2 })).toEqual({ text: 'Give me a hint.', choice: 'hint' })
  })

  it('sends nothing for a choice that only leaves Mây', () => {
    for (const kind of ['resume', 'keepReading', 'alone', 'end'] as const) expect(choiceMessage({ kind })).toBeNull()
  })
})

describe('entrySkill (E04-REQ-73)', () => {
  it('starts each quick choice with its skill, from the name the message stores', () => {
    const skills = (kinds: string[]) => kinds.map(entrySkill)
    expect(skills(['explain', 'another'])).toEqual(['explain-passage', 'explain-passage'])
    expect(skills(['hint'])).toEqual(['guide-with-questions'])
    expect(skills(['rolePlay', 'again'])).toEqual(['role-play', 'role-play'])
  })

  it('names no skill for a typed message or a choice that only leaves Mây', () => {
    for (const choice of [undefined, '', 'resume', 'alone', 'end']) expect(entrySkill(choice)).toBeUndefined()
  })

  it('gives a skill to every choice that sends a message', () => {
    const sends = [
      { kind: 'explain' },
      { kind: 'another' },
      { kind: 'hint', n: 1 },
      { kind: 'rolePlay' },
      { kind: 'again' },
    ] as const
    for (const c of sends) expect(entrySkill(choiceMessage(c)!.choice), c.kind).toBeDefined()
  })
})
