import { describe, expect, it } from 'vitest'
import {
  canSend,
  chatReducer,
  completedReply,
  contextLine,
  initialChat,
  latestExchange,
  returnTarget,
  showSuggestions,
  submitsOnKey,
  type ChatEvent,
  type ThreadItem,
} from '@/features/companion/chat-state'

const opened = (id: string, step: 'video' | 'quiz' | 'summary' = 'video'): ThreadItem => ({
  id,
  kind: 'opened',
  lesson: 'Lesson',
  place: { step },
})
const learner = (id: string): ThreadItem => ({ id, kind: 'learner', text: 'Hi' })
const may = (id: string): ThreadItem => ({ id, kind: 'may', text: 'Hello' })

describe('chatReducer', () => {
  it('keeps an unsent text through close and reopen (E04-REQ-23)', () => {
    const events: ChatEvent[] = [{ type: 'open' }, { type: 'type', text: 'Why?' }, { type: 'close' }, { type: 'open' }]
    const s = events.reduce(chatReducer, initialChat)
    expect(s).toEqual({ open: true, expanded: false, draft: 'Why?' })
  })

  it('clears the text once it is sent', () => {
    const events: ChatEvent[] = [{ type: 'type', text: 'Why?' }, { type: 'sent' }]
    const s = events.reduce(chatReducer, initialChat)
    expect(s.draft).toBe('')
  })

  it('can start open', () => {
    expect(initialChat.open).toBe(false)
    expect(chatReducer(initialChat, { type: 'open' }).open).toBe(true)
  })
})

describe('card state', () => {
  it('expands and collapses without touching the draft or the dialog', () => {
    const events: ChatEvent[] = [
      { type: 'type', text: 'Why?' },
      { type: 'expand' },
      { type: 'open' },
      { type: 'close' },
    ]
    expect(events.reduce(chatReducer, initialChat)).toEqual({ open: false, expanded: true, draft: 'Why?' })
    expect(chatReducer({ ...initialChat, expanded: true }, { type: 'collapse' }).expanded).toBe(false)
  })
})

describe('latestExchange (E04-REQ-19)', () => {
  it('is empty before anything is asked, even after an earlier step', () => {
    expect(latestExchange([opened('a')])).toEqual({ learner: null, may: null })
    expect(latestExchange([opened('a'), learner('b'), may('c'), opened('d', 'quiz')])).toEqual({
      learner: null,
      may: null,
    })
  })

  it('is the last question and its reply from the current step', () => {
    const items: ThreadItem[] = [
      opened('a'),
      { id: 'b', kind: 'learner', text: 'One' },
      { id: 'c', kind: 'may', text: 'R1' },
      { id: 'd', kind: 'learner', text: 'Two' },
      { id: 'e', kind: 'may', text: 'R2' },
    ]
    expect(latestExchange(items)).toEqual({ learner: 'Two', may: 'R2' })
  })

  it('shows a question that has no reply yet', () => {
    expect(latestExchange([opened('a'), { id: 'b', kind: 'learner', text: 'One' }])).toEqual({
      learner: 'One',
      may: null,
    })
  })
})

describe('returnTarget', () => {
  it('names where the learner returns to, by step', () => {
    expect(['video', 'slides', 'quiz', 'summary'].map((s) => returnTarget(s as 'video'))).toEqual([
      'video',
      'slides',
      'quiz',
      'lesson',
    ])
  })
})

describe('canSend', () => {
  it('is off while the text is empty or only spaces (E04-REQ-23)', () => {
    expect(canSend('', 'idle')).toBe(false)
    expect(canSend('  \n ', 'idle')).toBe(false)
    expect(canSend('Why?', 'idle')).toBe(true)
  })

  it('is off while a reply is written, and back on after a failure (E04-REQ-25, 27)', () => {
    expect(canSend('Why?', 'replying')).toBe(false)
    expect(canSend('Why?', 'failed')).toBe(true)
  })
})

describe('submitsOnKey', () => {
  it('sends on Enter, adds a line on Shift+Enter (E04-REQ-23)', () => {
    expect(submitsOnKey({ key: 'Enter', shiftKey: false })).toBe(true)
    expect(submitsOnKey({ key: 'Enter', shiftKey: true })).toBe(false)
    expect(submitsOnKey({ key: 'a', shiftKey: false })).toBe(false)
  })

  it('leaves Enter to an input method that is composing', () => {
    expect(submitsOnKey({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false)
  })
})

describe('showSuggestions', () => {
  it('names the step of the latest opening until the learner writes (E04-REQ-22)', () => {
    expect(showSuggestions([opened('a', 'quiz')])).toBe('quiz')
    expect(showSuggestions([opened('a'), learner('b'), may('c')])).toBeNull()
  })

  it('offers them again after a new opening', () => {
    expect(showSuggestions([opened('a'), learner('b'), may('c'), opened('d', 'summary')])).toBe('summary')
  })

  it('shows none for an empty thread', () => {
    expect(showSuggestions([])).toBeNull()
  })
})

describe('contextLine', () => {
  it('joins the parts and skips the empty ones (E04-REQ-21)', () => {
    expect(contextLine(['Lesson', 'Video', '0:06'])).toBe('Lesson · Video · 0:06')
    expect(contextLine(['Lesson', 'Summary', undefined])).toBe('Lesson · Summary')
  })
})

describe('completedReply', () => {
  it('returns the reply text once, when a run ends well (E04-REQ-29)', () => {
    const items = [opened('a'), learner('b'), may('c')]
    expect(completedReply('replying', 'idle', items)).toBe('Hello')
    expect(completedReply('idle', 'idle', items)).toBeNull()
    expect(completedReply('replying', 'replying', items)).toBeNull()
    expect(completedReply('replying', 'failed', items)).toBeNull()
  })

  it('returns nothing when the last item is not from Mây', () => {
    expect(completedReply('replying', 'idle', [opened('a'), learner('b')])).toBeNull()
  })
})

describe('the home place', () => {
  it('offers its suggestion until the learner writes, like a step', () => {
    const home: ThreadItem = { id: 'a', kind: 'opened', lesson: '', place: { step: 'home' } }
    expect(showSuggestions([home])).toBe('home')
    expect(showSuggestions([home, learner('b')])).toBeNull()
  })
})
