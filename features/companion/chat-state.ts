export type MayStep = 'video' | 'slides' | 'quiz' | 'summary'
// What a run is doing. `failed` keeps the learner's message and lets them write again.
export type MayStatus = 'idle' | 'replying' | 'failed'

// Where in the lesson the learner opened the conversation. `position` is a playback time, a slide number or a question number.
export type Place = { step: MayStep | 'home'; position?: string }
// A place in a lesson: the card and the invitation exist only there.
export type LessonPlace = Place & { step: MayStep }

// `opened` is the divider and Mây's opening line. Their words come from message keys, not from the item.
// `day` is the line above the first message of a day; its words are resolved by the caller.
export type ThreadItem =
  | { id: string; kind: 'opened'; lesson: string; place: Place }
  | { id: string; kind: 'day'; label: string }
  | { id: string; kind: 'learner' | 'may'; text: string }

// The open state and the unsent text live above the dialog, which unmounts when it closes.
export type ChatState = { open: boolean; expanded: boolean; draft: string }
export type ChatEvent =
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'expand' }
  | { type: 'collapse' }
  | { type: 'type'; text: string }
  | { type: 'sent' }

export const initialChat: ChatState = { open: false, expanded: false, draft: '' }

export function chatReducer(state: ChatState, event: ChatEvent): ChatState {
  switch (event.type) {
    case 'open':
      return { ...state, open: true }
    case 'close':
      return { ...state, open: false }
    case 'expand':
      return { ...state, expanded: true }
    case 'collapse':
      return { ...state, expanded: false }
    case 'type':
      return { ...state, draft: event.text }
    case 'sent':
      return { ...state, draft: '' }
  }
}

export const canSend = (draft: string, status: MayStatus) => status !== 'replying' && draft.trim() !== ''

// Enter sends and Shift+Enter adds a line. A key that confirms an input-method composition is not a send.
export const submitsOnKey = (e: { key: string; shiftKey: boolean; isComposing?: boolean }) =>
  e.key === 'Enter' && !e.shiftKey && !e.isComposing

export const contextLine = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ')

// The suggestions belong to the latest opening and go once the learner writes after it.
export function showSuggestions(items: ThreadItem[]): Place['step'] | null {
  const last = items.findLastIndex((i) => i.kind === 'opened')
  const at = items[last]
  if (!at || at.kind !== 'opened') return null
  return items.slice(last).some((i) => i.kind === 'learner') ? null : at.place.step
}

// A screen reader hears a reply once, when it is whole, never as it streams.
export function completedReply(before: MayStatus, now: MayStatus, items: ThreadItem[]): string | null {
  if (before !== 'replying' || now !== 'idle') return null
  const last = items.at(-1)
  return last?.kind === 'may' ? last.text : null
}

// What the card shows: the last question and its reply since the conversation was last opened from a step. Both are messages of the thread.
export function latestExchange(items: ThreadItem[]): { learner: string | null; may: string | null } {
  const from = items.findLastIndex((i) => i.kind === 'opened') + 1
  const messages = items.slice(from).filter((i) => i.kind === 'learner' || i.kind === 'may')
  const last = messages.at(-1)
  if (!last) return { learner: null, may: null }
  if (last.kind === 'learner') return { learner: last.text, may: null }
  const asked = messages.slice(0, -1).findLast((i) => i.kind === 'learner')
  return { learner: asked?.kind === 'learner' ? asked.text : null, may: last.kind === 'may' ? last.text : null }
}

// Where the return control leads. A later entry, such as the home page, passes its own.
export type ReturnTarget = 'video' | 'slides' | 'quiz' | 'lesson' | 'home' | 'ocean' | 'review' | 'profile'
export const returnTarget = (step: MayStep): ReturnTarget =>
  (({ video: 'video', slides: 'slides', quiz: 'quiz', summary: 'lesson' }) satisfies Record<MayStep, ReturnTarget>)[
    step
  ]
