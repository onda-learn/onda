import { describe, expect, it } from 'vitest'
import en from '@/messages/en.json'
import vi from '@/messages/vi.json'
import {
  cardState,
  dayKind,
  DECLINED_KEY,
  messageContext,
  formatPosition,
  hintsUsed,
  homeItems,
  initialThread,
  threadItems,
  threadReducer,
  type Here,
  type MessageContext,
  type StoredMessage,
  type ThreadState,
} from '@/features/companion/conversation'
import { quickChoices } from '@/features/companion/quick-choices'

const user = (
  id: string,
  text: string,
  context: MessageContext | null = { step: 'video', position: 6 },
): StoredMessage => ({ id, role: 'user', text, context })
const may = (id: string, text: string): StoredMessage => ({ id, role: 'assistant', text, context: null })
const q1: Here = { step: 'quiz', questionId: 'q1' }
const q2: Here = { step: 'quiz', questionId: 'q2' }

const options = {
  lesson: 'Lesson',
  where: (h: Here) => ({ step: h.step, position: h.step === 'video' ? formatPosition(h.position ?? 0) : h.questionId }),
  label: (choice: string, n?: number) => (choice === 'hint' ? `Hint ${n}/2` : `label:${choice}`),
  declined: (topic: string) => `declined:${topic}`,
}
const build = (messages: StoredMessage[], here: Here = { step: 'video', position: 6 }) =>
  threadItems(messages, here, options)
const kinds = (items: { kind: string }[]) => items.map((i) => i.kind)

describe('formatPosition', () => {
  it('writes minutes and seconds, and hours when there are any', () => {
    expect([6, 125, 3725, 6.9].map(formatPosition)).toEqual(['0:06', '2:05', '1:02:05', '0:06'])
  })
})

describe('hintsUsed (E04-REQ-20)', () => {
  const asked = (id: string, question: string) =>
    user(id, 'Give me a hint', { step: 'quiz', question_id: question, choice: 'hint' })
  it('counts the hints of one question from the stored messages', () => {
    const messages = [
      asked('a', 'q1'),
      may('r', '…'),
      asked('b', 'q1'),
      asked('c', 'q2'),
      user('d', 'typed', { step: 'quiz', question_id: 'q1' }),
    ]
    expect(hintsUsed(messages, 'q1')).toBe(2)
    expect(hintsUsed(messages, 'q2')).toBe(1)
    expect(hintsUsed(messages, 'q3')).toBe(0)
  })

  it('leaves no hint choice after two, also after a reload', () => {
    const messages = [asked('a', 'q1'), may('r', 'x'), asked('b', 'q1')]
    const choices = quickChoices(cardState('quiz', messages, { questionId: 'q1', checked: false }))
    expect(choices).toEqual([{ kind: 'alone' }])
  })

  it('counts a hint that failed and was asked again once', () => {
    expect(hintsUsed([asked('a', 'q1'), asked('b', 'q1')], 'q1')).toBe(1)
  })
})

describe('messageContext (E04-REQ-74)', () => {
  it('carries the interface language of every message, with where the learner is', () => {
    expect(messageContext({ step: 'video', position: 6.9, activityId: 'a1' }, 'vi', 'explain')).toEqual({
      step: 'video',
      position: 6,
      activity_id: 'a1',
      choice: 'explain',
      language: 'vi',
    })
    expect(messageContext({ step: 'quiz', questionId: 'q1' }, 'en')).toEqual({
      step: 'quiz',
      question_id: 'q1',
      language: 'en',
    })
  })

  it('stays well under the 1 KiB the database allows', () => {
    const id = crypto.randomUUID()
    expect(
      JSON.stringify(
        messageContext({ step: 'video', position: 99999, questionId: id, activityId: id }, 'vi', 'another'),
      ).length,
    ).toBeLessThan(300)
  })
})

describe('cardState on slides', () => {
  const asked = (choice: string) => [
    { id: 'm1', role: 'user' as const, text: 'x', context: { step: 'slides' as const, position: 2, choice } },
  ]
  it('offers the first two choices, then the other one and a way back', () => {
    expect(cardState('slides', [], {})).toEqual({ step: 'slides', asked: null })
    expect(cardState('slides', asked('explain'), {})).toEqual({ step: 'slides', asked: 'explain' })
    expect(messageContext({ step: 'slides', position: 2, activityId: 'a1' }, 'en', 'explain')).toEqual({
      step: 'slides',
      position: 2,
      activity_id: 'a1',
      choice: 'explain',
      language: 'en',
    })
  })
})

describe('cardState', () => {
  it('takes the video transcript from the caller', () => {
    expect(cardState('video', [], { transcript: true })).toEqual({ step: 'video', asked: null, transcript: true })
  })

  it('remembers the last quick question on a video', () => {
    expect(cardState('video', [], {})).toEqual({ step: 'video', asked: null, transcript: false })
    expect(cardState('video', [user('a', 'x', { step: 'video', choice: 'another' })], {})).toEqual({
      step: 'video',
      asked: 'another',
      transcript: false,
    })
    expect(cardState('video', [user('a', 'x', { step: 'video', choice: 'explain' }), user('b', 'typed')], {})).toEqual({
      step: 'video',
      asked: null,
      transcript: false,
    })
  })

  it('shows the role play as started once a learner began it', () => {
    expect(cardState('summary', [], {})).toEqual({ step: 'summary', play: 'idle' })
    expect(cardState('summary', [user('a', 'x', { step: 'summary', choice: 'rolePlay' })], {})).toEqual({
      step: 'summary',
      play: 'playing',
    })
  })
})

describe('threadItems (E04-REQ-22, 26)', () => {
  it('opens an empty conversation with one divider for the current place', () => {
    expect(build([])).toEqual([
      { id: 'opened', kind: 'opened', lesson: 'Lesson', place: { step: 'video', position: '0:06' } },
    ])
  })

  it('keeps one divider while the learner stays on a step', () => {
    const items = build([user('a', 'one'), may('b', 'two'), user('c', 'three'), may('d', 'four')])
    expect(kinds(items)).toEqual(['opened', 'learner', 'may', 'learner', 'may'])
  })

  it('adds a divider when the learner opens from a new step or a new question', () => {
    const quiz = (id: string, q: string) => user(id, 'x', { step: 'quiz', question_id: q })
    expect(kinds(build([user('a', 'one'), may('b', 'two')], q1))).toEqual(['opened', 'learner', 'may', 'opened'])
    expect(kinds(build([quiz('a', 'q1'), may('b', 'two')], q2))).toEqual(['opened', 'learner', 'may', 'opened'])
    expect(kinds(build([quiz('a', 'q1'), may('b', 'two')], q1))).toEqual(['opened', 'learner', 'may'])
  })

  it('shows a quick choice by its message key and a hint with its number', () => {
    const hint = (id: string) => user(id, 'Give me a hint', { step: 'quiz', question_id: 'q1', choice: 'hint' })
    const items = build([
      user('a', 'Explain this part', { step: 'video', choice: 'explain' }),
      may('b', 'r'),
      hint('c'),
      may('x', 'r'),
      hint('d'),
      user('e', 'my own words', { step: 'video' }),
    ])
    expect(items.flatMap((i) => (i.kind === 'learner' ? [i.text] : []))).toEqual([
      'label:explain',
      'Hint 1/2',
      'Hint 2/2',
      'my own words',
    ])
  })

  it('shows a message that was sent again once', () => {
    const items = build([user('a', 'same'), user('b', 'same'), user('c', 'other'), may('d', 'reply')])
    expect(items.flatMap((i) => (i.kind === 'learner' ? [i.id] : []))).toEqual(['b', 'c'])
  })
})

describe('threadReducer (E04-REQ-25, 27)', () => {
  const idle: ThreadState = initialThread({ messages: [], activeRunId: null, failed: false })
  const sent = threadReducer(idle, { type: 'send', message: user('a', 'hi') })

  it('starts from what is stored', () => {
    expect(initialThread({ messages: [user('a', 'hi')], activeRunId: 'r1', failed: false })).toMatchObject({
      status: 'replying',
      runId: 'r1',
    })
    expect(initialThread({ messages: [user('a', 'hi')], activeRunId: null, failed: true })).toMatchObject({
      status: 'failed',
      runId: null,
    })
    expect(idle.status).toBe('idle')
  })

  it('replies while the run is open, and shows the text as it arrives', () => {
    const live = threadReducer(threadReducer(sent, { type: 'started', runId: 'r1' }), { type: 'text', text: 'Hel' })
    expect(live).toMatchObject({ status: 'replying', runId: 'r1', partial: 'Hel' })
  })

  it('stores a finished reply as the learner then reads it', () => {
    const live = threadReducer(threadReducer(sent, { type: 'started', runId: 'r1' }), { type: 'text', text: 'Hel' })
    const done = threadReducer(live, { type: 'ended', status: 'completed', text: 'Hello' })
    expect(done).toMatchObject({ status: 'idle', runId: null, partial: '' })
    expect(done.messages.map((m) => m.text)).toEqual(['hi', 'Hello'])
  })

  it('keeps the text written so far when the learner stops the run', () => {
    const live = threadReducer(sent, { type: 'started', runId: 'r1' })
    const done = threadReducer(live, { type: 'ended', status: 'cancelled', text: 'Hel' })
    expect(done.status).toBe('idle')
    expect(done.messages.map((m) => m.text)).toEqual(['hi', 'Hel'])
  })

  it('adds no empty reply when a run is stopped before any text', () => {
    const done = threadReducer(threadReducer(sent, { type: 'started', runId: 'r1' }), {
      type: 'ended',
      status: 'cancelled',
      text: '',
    })
    expect(done.messages).toHaveLength(1)
  })

  it('fails with the learner message kept, for a failed run and for a refused start', () => {
    const live = threadReducer(sent, { type: 'started', runId: 'r1' })
    for (const state of [
      threadReducer(live, { type: 'ended', status: 'failed', text: '' }),
      threadReducer(sent, { type: 'refused' }),
    ]) {
      expect(state).toMatchObject({ status: 'failed', runId: null, partial: '' })
      expect(state.messages.map((m) => m.text)).toEqual(['hi'])
    }
  })
})

describe('a fixed reply (E04-REQ-84)', () => {
  const declined: StoredMessage = { id: 'm', role: 'assistant', text: '', context: null, declined: 'self_harm' }
  const shown = (keys: Record<string, string>) =>
    threadItems(
      [user('a', 'hi'), declined],
      { step: 'video', position: 6 },
      { ...options, declined: (topic) => keys[DECLINED_KEY[topic]]! },
    ).at(-1)

  it('stores the topic and shows its words from the message keys, in each language', () => {
    expect(shown(en.companion)).toEqual({ id: 'm', kind: 'may', text: en.companion.declinedSelfHarm })
    expect(shown(vi.companion)).toEqual({ id: 'm', kind: 'may', text: vi.companion.declinedSelfHarm })
    expect(en.companion.declinedSelfHarm).not.toBe(vi.companion.declinedSelfHarm)
  })

  it('shows the words in the language the learner wrote in, whatever the interface language', () => {
    const texts = {
      vi: Object.values(DECLINED_KEY).map((k) => vi.companion[k]),
      en: Object.values(DECLINED_KEY).map((k) => en.companion[k]),
    }
    const items = threadItems(
      [user('a', 'hi'), { ...declined, declinedLanguage: 'vi' }],
      { step: 'video', position: 6 },
      { ...options, declined: (topic, language) => (language === 'vi' ? vi : en).companion[DECLINED_KEY[topic]] },
    )
    expect(items.at(-1)).toEqual({ id: 'm', kind: 'may', text: vi.companion.declinedSelfHarm })
    expect(texts.vi).not.toEqual(texts.en)
  })

  it('keeps the language from the live end of a run', () => {
    const live = threadReducer(
      threadReducer(initialThread({ messages: [], activeRunId: null, failed: false }), {
        type: 'send',
        message: user('a', 'hi'),
      }),
      { type: 'started', runId: 'r1' },
    )
    const done = threadReducer(live, {
      type: 'ended',
      status: 'completed',
      text: '',
      declined: 'self_harm',
      declinedLanguage: 'vi',
    })
    expect(done.messages.at(-1)).toMatchObject({ declined: 'self_harm', declinedLanguage: 'vi' })
  })

  it('has its own words for each topic in both languages, and no phone number', () => {
    for (const keys of [en.companion, vi.companion] as Record<string, string>[]) {
      const texts = Object.values(DECLINED_KEY).map((key) => keys[key]!)
      expect(new Set(texts).size).toBe(3)
      for (const text of texts) expect(text).not.toMatch(/\d/)
    }
  })

  it('keeps a fixed reply as Mây’s message when the run ends with one', () => {
    const live = threadReducer(
      threadReducer(initialThread({ messages: [], activeRunId: null, failed: false }), {
        type: 'send',
        message: user('a', 'hi'),
      }),
      { type: 'started', runId: 'r1' },
    )
    const done = threadReducer(threadReducer(live, { type: 'text', text: 'I will tell you about ' }), {
      type: 'ended',
      status: 'completed',
      text: '',
      declined: 'violence',
    })
    expect(done).toMatchObject({ status: 'idle', partial: '' })
    expect(done.messages.at(-1)).toMatchObject({ role: 'assistant', text: '', declined: 'violence' })
  })
})

describe('homeItems', () => {
  const opts = { declined: (topic: string) => `declined:${topic}` }
  const asked = (id: string, text: string): StoredMessage => user(id, text, { step: 'home', language: 'en' })

  it('opens an empty thread with Mây’s opening line and nothing else', () => {
    expect(homeItems([], opts)).toEqual([{ id: 'opened', kind: 'opened', lesson: '', place: { step: 'home' } }])
  })

  it('keeps the opening first, then the messages in order, with no divider between them', () => {
    const items = homeItems([asked('a', 'Which lesson?'), may('b', 'This one.'), asked('c', 'And another?')], opts)
    expect(items.map((i) => [i.kind, 'text' in i ? i.text : ''])).toEqual([
      ['opened', ''],
      ['learner', 'Which lesson?'],
      ['may', 'This one.'],
      ['learner', 'And another?'],
    ])
  })

  it('shows a fixed reply in words from the key, and a message sent again after a failure once', () => {
    const items = homeItems(
      [asked('a', 'x'), { ...may('b', ''), declined: 'violence' }, asked('c', 'same'), asked('d', 'same')],
      opts,
    )
    expect(items.map((i) => ('text' in i ? i.text : ''))).toEqual(['', 'x', 'declined:violence', 'same'])
  })

  it('has no fixed opening line when Mây spoke first: a greeting being written, or a stored first message from Mây', () => {
    expect(homeItems([], { ...opts, live: '' })).toEqual([])
    expect(homeItems([], { ...opts, live: 'Chào' })).toEqual([{ id: 'streaming', kind: 'may', text: 'Chào' }])
    expect(homeItems([may('a', 'Chào Lan!'), asked('b', 'Mình làm kế toán')], opts).map((i) => i.kind)).toEqual([
      'may',
      'learner',
    ])
    // A lesson-less thread that starts with the learner keeps its opening.
    expect(homeItems([asked('a', 'Hi')], opts)[0]).toMatchObject({ kind: 'opened' })
  })

  it('has the same keys for the opening line and the suggestion in both languages', () => {
    for (const key of ['openingHome', 'suggestHomeA', 'stepHome']) {
      expect((en.companion as Record<string, string>)[key]).toBeTruthy()
      expect((vi.companion as Record<string, string>)[key]).toBeTruthy()
    }
  })
})

describe('the hint count and the window of a run (E10-REQ-25)', () => {
  it('counts every hint of the stored conversation, however far back, and labels the third message "Hint 2/2"', () => {
    const asked = (id: string) => user(id, 'Give me a hint', { step: 'quiz', question_id: 'q1', choice: 'hint' })
    const filler = Array.from({ length: 30 }, (_, i) => [
      user(`u${i}`, `typed ${i}`, { step: 'quiz', question_id: 'q1' }),
      may(`m${i}`, 'ok'),
    ]).flat()
    const messages = [asked('h1'), may('r1', 'x'), asked('h2'), may('r2', 'y'), ...filler]
    // A run sends only the last 20 messages, and none of the hints is among them.
    expect(messages.slice(-20).some((m) => m.context?.choice === 'hint')).toBe(false)
    expect(hintsUsed(messages, 'q1')).toBe(2)
    expect(
      build(messages, q1)
        .filter((i) => i.kind === 'learner' && i.text.startsWith('Hint'))
        .map((i) => (i as { text: string }).text),
    ).toEqual(['Hint 1/2', 'Hint 2/2'])
  })
})

describe('day lines (E10-REQ-41)', () => {
  const at = (iso: string, m: StoredMessage): StoredMessage => ({ ...m, at: iso })
  const dayLine = (day: string) => `day:${day}`
  const messages = [
    at('2026-12-20T09:00:00Z', user('a', 'one', { step: 'home' })),
    at('2026-12-20T09:01:00Z', may('b', 'two')),
    at('2026-12-21T08:00:00Z', user('c', 'three', { step: 'home' })),
    at('2026-12-22T01:00:00Z', may('d', 'four')),
  ]
  const lines = (items: { kind: string; label?: string }[]) => items.flatMap((i) => (i.kind === 'day' ? [i.label] : []))

  it('puts one line above the first message of each day, in the given time zone', () => {
    expect(lines(homeItems(messages, { declined: () => '', timeZone: 'UTC', dayLine }))).toEqual([
      'day:2026-12-20',
      'day:2026-12-21',
      'day:2026-12-22',
    ])
    expect(lines(homeItems(messages, { declined: () => '', timeZone: 'Asia/Ho_Chi_Minh', dayLine }))).toEqual([
      'day:2026-12-20',
      'day:2026-12-21',
      'day:2026-12-22',
    ])
    expect(lines(homeItems(messages, { declined: () => '', timeZone: 'America/Los_Angeles', dayLine }))).toEqual([
      'day:2026-12-20',
      'day:2026-12-21',
    ])
  })

  it('puts each line right before its first message, after the opening line', () => {
    const items = homeItems(messages, { declined: () => '', timeZone: 'UTC', dayLine })
    expect(items.map((i) => (i.kind === 'day' ? 'day' : i.kind))).toEqual([
      'opened',
      'day',
      'learner',
      'may',
      'day',
      'learner',
      'day',
      'may',
    ])
  })

  it('leaves out the opening line while older messages are still to load', () => {
    expect(homeItems(messages, { declined: () => '', timeZone: 'UTC', dayLine, earlier: true })[0]).toMatchObject({
      kind: 'day',
    })
  })

  it('adds a line for today before a reply that is being written, once', () => {
    const items = homeItems(messages.slice(0, 2), {
      declined: () => '',
      timeZone: 'UTC',
      dayLine,
      live: 'Hel',
      now: new Date('2026-12-22T07:00:00Z'),
    })
    expect(items.slice(-2)).toEqual([
      { id: 'day-2026-12-22', kind: 'day', label: 'day:2026-12-22' },
      { id: 'streaming', kind: 'may', text: 'Hel' },
    ])
    // Nothing yet from Mây: the line stands alone, for the waiting dots below it.
    expect(
      homeItems(messages.slice(0, 2), {
        declined: () => '',
        timeZone: 'UTC',
        dayLine,
        live: '',
        now: new Date('2026-12-22T07:00:00Z'),
      }).at(-1),
    ).toMatchObject({ kind: 'day' })
    // The last message is from today already.
    expect(
      lines(
        homeItems(messages, {
          declined: () => '',
          timeZone: 'UTC',
          dayLine,
          live: 'x',
          now: new Date('2026-12-22T07:00:00Z'),
        }),
      ),
    ).toEqual(['day:2026-12-20', 'day:2026-12-21', 'day:2026-12-22'])
  })

  it('shows lines in a lesson conversation too, above the divider of the first message of a day', () => {
    const inLesson = [
      at('2026-12-20T09:00:00Z', user('a', 'one')),
      at('2026-12-20T09:01:00Z', may('b', 'two')),
      at('2026-12-21T08:00:00Z', user('c', 'three')),
    ]
    const items = threadItems(inLesson, { step: 'video', position: 6 }, { ...options, timeZone: 'UTC', dayLine })
    expect(items.map((i) => i.kind)).toEqual(['day', 'opened', 'learner', 'may', 'day', 'learner'])
  })

  it('shows no line for a message with no time', () => {
    expect(lines(homeItems([user('a', 'x')], { declined: () => '', timeZone: 'UTC', dayLine }))).toEqual([])
  })

  it('tells today, yesterday and an earlier date', () => {
    expect(dayKind('2026-12-22', '2026-12-22')).toBe('today')
    expect(dayKind('2026-12-21', '2026-12-22')).toBe('yesterday')
    expect(dayKind('2026-11-30', '2026-12-01')).toBe('yesterday')
    expect(dayKind('2026-12-20', '2026-12-22')).toBe('date')
  })

  it('has day words in both languages', () => {
    for (const keys of [en.companion, vi.companion] as Record<string, string>[])
      for (const key of ['dayToday', 'dayYesterday']) expect(keys[key]).toBeTruthy()
  })
})

describe('older messages and the opening line in the thread', () => {
  const loaded = { messages: [user('c', 'new')], activeRunId: null, failed: false, hasMore: true as const }

  it('starts with the flag of the stored conversation, and puts older messages first', () => {
    const state = initialThread(loaded)
    expect(state.hasMore).toBe(true)
    const next = threadReducer(state, {
      type: 'older',
      messages: [user('a', 'old'), may('b', 'older reply')],
      hasMore: false,
    })
    expect(next.messages.map((m) => m.id)).toEqual(['a', 'b', 'c'])
    expect(next.hasMore).toBe(false)
  })

  it('takes an older message once, whatever the order of arrival', () => {
    const state = initialThread(loaded)
    const next = threadReducer(threadReducer(state, { type: 'older', messages: [user('a', 'old')], hasMore: true }), {
      type: 'older',
      messages: [user('a', 'old')],
      hasMore: true,
    })
    expect(next.messages.map((m) => m.id)).toEqual(['a', 'c'])
  })

  it('waits for a run that no learner message started, and stores its text as Mây’s message', () => {
    const state = threadReducer(initialThread({ messages: [user('a', 'old')], activeRunId: null, failed: false }), {
      type: 'opened',
      runId: 'r9',
    })
    expect(state).toMatchObject({ status: 'replying', runId: 'r9', partial: '' })
    const done = threadReducer(threadReducer(state, { type: 'text', text: 'Hi' }), {
      type: 'ended',
      status: 'completed',
      text: 'Hi there',
    })
    expect(done.messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'old'],
      ['assistant', 'Hi there'],
    ])
    expect(done.status).toBe('idle')
  })
})
