import type { MayStatus, MayStep, Place, ThreadItem } from './chat-state.ts'
import type { Topic } from '@/server/agents/declined'
import type { Locale } from '@/server/i18n/resolve-locale'
import type { CardState } from './quick-choices.ts'

// The stored conversation of one learner and one lesson, and what the screen derives from it.
// The stored messages are the record: the thread, the card's choices and the hint count all come from them.

// What a stored message says about where the learner was. The database holds the same shape (`agent_messages.context`).
export type MessageContext = { step: MayStep | 'home'; position?: number; question_id?: string; activity_id?: string; choice?: string; language?: Locale }
// A fixed reply stores its topic and the language of the term, and no text. Without a language it reads in the interface language.
export type StoredMessage = { id: string; role: 'user' | 'assistant'; text: string; context: MessageContext | null; declined?: Topic; declinedLanguage?: string }
export const DECLINED_KEY = { self_harm: 'declinedSelfHarm', sexual: 'declinedSexual', violence: 'declinedViolence' } as const satisfies Record<Topic, string>
export type LoadedConversation = { messages: StoredMessage[]; activeRunId: string | null; failed: boolean }

// Where the learner is now. `position` is playback seconds on a video.
export type Here = { step: MayStep; position?: number; questionId?: string }

export function formatPosition(seconds: number): string {
  const s = Math.floor(seconds)
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
  const two = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${two(m)}:${two(r)}` : `${m}:${two(r)}`
}

// The context a message sends: where the learner is, the quick choice they took and the interface language.
export const messageContext = (here: Here & { activityId?: string }, language: Locale, choice?: string): MessageContext => ({
  step: here.step,
  ...(here.position === undefined ? {} : { position: Math.floor(here.position) }),
  ...(here.questionId ? { question_id: here.questionId } : {}),
  ...(here.activityId ? { activity_id: here.activityId } : {}),
  ...(choice ? { choice } : {}),
  language,
})

const isStep = (step: MessageContext['step']): step is MayStep => step === 'video' || step === 'quiz' || step === 'summary'

// A new question is a new place; a moving playback position is not.
const placeKey = (step: MayStep, questionId?: string) => (step === 'quiz' ? `quiz:${questionId ?? ''}` : step)

const hereOf = (context: MessageContext | null): Here | null =>
  context && isStep(context.step) ? { step: context.step, position: context.position, questionId: context.question_id } : null

// A message sent again after a failed reply stands once.
const withoutResent = (messages: StoredMessage[]) =>
  messages.filter((m, i) => {
    const next = messages[i + 1]
    return !(m.role === 'user' && next?.role === 'user' && next.text === m.text && next.context?.choice === m.context?.choice && next.context?.question_id === m.context?.question_id)
  })

// A hint that failed and was asked again counts once.
export const hintsUsed = (messages: StoredMessage[], questionId: string) =>
  withoutResent(messages).filter((m) => m.role === 'user' && m.context?.choice === 'hint' && m.context.question_id === questionId).length

export function threadItems(
  messages: StoredMessage[],
  here: Here,
  o: {
    lesson: string
    where: (here: Here) => Place
    // The words of a quick choice, from message keys. Undefined shows the stored text.
    label: (choice: string, n?: number) => string | undefined
    // The words of a fixed reply, from message keys.
    declined: (topic: Topic, language?: string) => string
  },
): ThreadItem[] {
  const items: ThreadItem[] = []
  let at: string | null = null
  const hints = new Map<string, number>()
  for (const m of withoutResent(messages)) {
    if (m.role === 'assistant') {
      items.push({ id: m.id, kind: 'may', text: m.declined ? o.declined(m.declined, m.declinedLanguage) : m.text })
      continue
    }
    const h = hereOf(m.context)
    if (h && placeKey(h.step, h.questionId) !== at) {
      at = placeKey(h.step, h.questionId)
      items.push({ id: `opened-${m.id}`, kind: 'opened', lesson: o.lesson, place: o.where(h) })
    }
    let n: number | undefined
    if (m.context?.choice === 'hint') {
      const key = m.context.question_id ?? ''
      hints.set(key, (n = (hints.get(key) ?? 0) + 1))
    }
    items.push({ id: m.id, kind: 'learner', text: (m.context?.choice && o.label(m.context.choice, n)) || m.text })
  }
  if (placeKey(here.step, here.questionId) !== at) items.push({ id: 'opened', kind: 'opened', lesson: o.lesson, place: o.where(here) })
  return items
}

// The thread of the home conversation: Mây's opening, then every message in order. It has no lesson and no divider.
export const homeItems = (messages: StoredMessage[], o: { declined: (topic: Topic, language?: string) => string }): ThreadItem[] => [
  { id: 'opened', kind: 'opened', lesson: '', place: { step: 'home' } },
  ...withoutResent(messages).map((m): ThreadItem => (m.role === 'assistant' ? { id: m.id, kind: 'may', text: m.declined ? o.declined(m.declined, m.declinedLanguage) : m.text } : { id: m.id, kind: 'learner', text: m.text })),
]

// What the card offers, from the stored messages of this step.
export function cardState(step: MayStep, messages: StoredMessage[], o: { questionId?: string; checked?: boolean; transcript?: boolean }): CardState {
  const mine = messages.filter((m) => m.role === 'user' && m.context?.step === step)
  if (step === 'video') {
    const asked = mine.at(-1)?.context?.choice
    return { step, asked: asked === 'explain' || asked === 'another' ? asked : null, transcript: o.transcript ?? false }
  }
  if (step === 'quiz') return { step, hints: o.questionId ? hintsUsed(messages, o.questionId) : 0, checked: o.checked ?? false }
  return { step, play: mine.some((m) => m.context?.choice === 'rolePlay') ? 'playing' : 'idle' }
}

export type ThreadState = { messages: StoredMessage[]; status: MayStatus; runId: string | null; partial: string }
export type ThreadEvent =
  | { type: 'send'; message: StoredMessage }
  | { type: 'started'; runId: string }
  | { type: 'text'; text: string }
  | { type: 'ended'; status: 'completed' | 'failed' | 'cancelled'; text: string; declined?: Topic; declinedLanguage?: string }
  | { type: 'refused' }

export const initialThread = (loaded: LoadedConversation): ThreadState => ({
  messages: loaded.messages,
  status: loaded.activeRunId ? 'replying' : loaded.failed ? 'failed' : 'idle',
  runId: loaded.activeRunId,
  partial: '',
})

export function threadReducer(state: ThreadState, event: ThreadEvent): ThreadState {
  switch (event.type) {
    case 'send':
      return { messages: [...state.messages, event.message], status: 'replying', runId: null, partial: '' }
    case 'started':
      return { ...state, runId: event.runId }
    case 'text':
      return { ...state, partial: event.text }
    case 'ended': {
      // A finished or stopped run keeps its text as Mây's message. A failed one keeps only the learner's.
      const text = event.status === 'failed' ? '' : event.text
      const declined = event.status === 'failed' ? undefined : event.declined
      const reply: StoredMessage[] =
        (text || declined) && state.runId
          ? [{ id: `run-${state.runId}`, role: 'assistant', text, context: null, ...(declined ? { declined, ...(event.declinedLanguage ? { declinedLanguage: event.declinedLanguage } : {}) } : {}) }]
          : []
      return { messages: [...state.messages, ...reply], status: event.status === 'failed' ? 'failed' : 'idle', runId: null, partial: '' }
    }
    case 'refused':
      return { ...state, status: 'failed', runId: null, partial: '' }
  }
}
