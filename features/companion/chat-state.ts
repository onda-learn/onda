export type MayStep = 'video' | 'quiz' | 'summary'
// What a run is doing. `failed` keeps the learner's message and lets them write again.
export type MayStatus = 'idle' | 'replying' | 'failed'

// Where in the lesson the learner opened the conversation. `position` is a playback time or a question number.
export type Place = { step: MayStep; position?: string }

// `opened` is the divider and Mây's opening line. Their words come from message keys, not from the item.
export type ThreadItem = { id: string; kind: 'opened'; lesson: string; place: Place } | { id: string; kind: 'learner' | 'may'; text: string }

// The open state and the unsent text live above the dialog, which unmounts when it closes.
export type ChatState = { open: boolean; draft: string }
export type ChatEvent = { type: 'open' } | { type: 'close' } | { type: 'type'; text: string } | { type: 'sent' }

export const initialChat: ChatState = { open: false, draft: '' }

export function chatReducer(state: ChatState, event: ChatEvent): ChatState {
  switch (event.type) {
    case 'open':
      return { ...state, open: true }
    case 'close':
      return { ...state, open: false }
    case 'type':
      return { ...state, draft: event.text }
    case 'sent':
      return { ...state, draft: '' }
  }
}

export const canSend = (draft: string, status: MayStatus) => status !== 'replying' && draft.trim() !== ''

// Enter sends and Shift+Enter adds a line. A key that confirms an input-method composition is not a send.
export const submitsOnKey = (e: { key: string; shiftKey: boolean; isComposing?: boolean }) => e.key === 'Enter' && !e.shiftKey && !e.isComposing

export const contextLine = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ')

// The suggestions belong to the latest opening and go once the learner writes after it.
export function showSuggestions(items: ThreadItem[]): MayStep | null {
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
