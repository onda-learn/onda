import { describe, expect, it } from 'vitest'
import { canSend, chatReducer, completedReply, contextLine, initialChat, showSuggestions, submitsOnKey, type ChatEvent, type ThreadItem } from '@/features/companion/chat-state'

const opened = (id: string, step: 'video' | 'quiz' | 'summary' = 'video'): ThreadItem => ({ id, kind: 'opened', lesson: 'Lesson', place: { step } })
const learner = (id: string): ThreadItem => ({ id, kind: 'learner', text: 'Hi' })
const may = (id: string): ThreadItem => ({ id, kind: 'may', text: 'Hello' })

describe('chatReducer', () => {
  it('keeps an unsent text through close and reopen (E04-REQ-23)', () => {
    const events: ChatEvent[] = [{ type: 'open' }, { type: 'type', text: 'Why?' }, { type: 'close' }, { type: 'open' }]
    const s = events.reduce(chatReducer, initialChat)
    expect(s).toEqual({ open: true, draft: 'Why?' })
  })

  it('clears the text once it is sent', () => {
    const events: ChatEvent[] = [{ type: 'type', text: 'Why?' }, { type: 'sent' }]
    const s = events.reduce(chatReducer, initialChat)
    expect(s.draft).toBe('')
  })

  it('can start open', () => {
    expect(initialChat.open).toBe(false)
    expect(chatReducer({ open: false, draft: '' }, { type: 'open' }).open).toBe(true)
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
