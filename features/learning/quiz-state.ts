export type QuizPhase = 'question' | 'checking' | 'wrong' | 'correct' | 'offline' | 'save-failed' | 'earlier'
export type Outcome = 'wrong' | 'correct'

export type QuizState = {
  phase: QuizPhase
  selected: number | null
  // One id per submission. A retry after a lost connection resends it (E01-REQ-18.3).
  attemptId: string | null
  outcome: Outcome | null
  feedback: string | null
  // True only after the server confirmed the progress save (E01-REQ-12.3).
  saved: boolean
  // The member has answered enough different questions right for the Quiz to be complete.
  quizComplete: boolean
}

export type QuizEvent =
  | { type: 'select'; index: number }
  | { type: 'check'; attemptId: string }
  | { type: 'scored'; isCorrect: boolean; explanation: string; progressSaved: boolean; quizComplete: boolean }
  | { type: 'failed' }
  | { type: 'retry' }
  | { type: 'saved'; quizComplete: boolean }
  | { type: 'tryAgain' }

export const initialQuizState: QuizState = {
  phase: 'question',
  selected: null,
  attemptId: null,
  outcome: null,
  feedback: null,
  saved: false,
  quizComplete: false,
}

export function quizReducer(state: QuizState, event: QuizEvent): QuizState {
  switch (event.type) {
    case 'select':
      return state.phase === 'question' ? { ...state, selected: event.index } : state
    case 'check':
      return state.phase === 'question' && state.selected !== null
        ? { ...state, phase: 'checking', attemptId: event.attemptId }
        : state
    case 'scored': {
      if (state.phase !== 'checking') return state
      const outcome = event.isCorrect ? 'correct' : 'wrong'
      return {
        ...state,
        phase: event.progressSaved ? outcome : 'save-failed',
        outcome,
        feedback: event.explanation,
        saved: event.progressSaved,
        quizComplete: event.quizComplete,
      }
    }
    case 'failed':
      return state.phase === 'checking' ? { ...state, phase: 'offline' } : state
    case 'retry':
      return state.phase === 'offline' ? { ...state, phase: 'checking' } : state
    case 'saved':
      return state.phase === 'save-failed' && state.outcome
        ? { ...state, phase: state.outcome, saved: true, quizComplete: event.quizComplete }
        : state
    case 'tryAgain':
      return state.phase === 'wrong' ? initialQuizState : state
  }
}
