import { describe, expect, it } from 'vitest'
import { initialQuizState, quizReducer, type QuizEvent, type QuizState } from '@/features/learning/quiz-state'

const run = (events: QuizEvent[], from: QuizState = initialQuizState) => events.reduce(quizReducer, from)
const scored = (isCorrect: boolean, progressSaved = true): QuizEvent => ({
  type: 'scored',
  isCorrect,
  explanation: 'why',
  progressSaved,
  quizComplete: isCorrect && progressSaved,
})

describe('quizReducer', () => {
  it('lets the learner change the choice until Check (E01-REQ-09.1)', () => {
    const s = run([
      { type: 'select', index: 0 },
      { type: 'select', index: 2 },
    ])
    expect(s).toMatchObject({ phase: 'question', selected: 2 })
  })

  it('blocks a second submission while checking (E01-REQ-09.4)', () => {
    const s = run([
      { type: 'select', index: 1 },
      { type: 'check', attemptId: 'id-1' },
    ])
    expect(s.phase).toBe('checking')
    expect(
      run(
        [
          { type: 'check', attemptId: 'id-2' },
          { type: 'select', index: 0 },
        ],
        s,
      ),
    ).toMatchObject({ attemptId: 'id-1', selected: 1 })
  })

  it('keeps the choice offline and retries with the first attempt id (E01-REQ-18.1, 18.3)', () => {
    const s = run([{ type: 'select', index: 1 }, { type: 'check', attemptId: 'id-1' }, { type: 'failed' }])
    expect(s).toMatchObject({ phase: 'offline', selected: 1, attemptId: 'id-1' })
    const again = run([{ type: 'retry' }], s)
    expect(again).toMatchObject({ phase: 'checking', selected: 1, attemptId: 'id-1' })
  })

  it('uses a new attempt id after Try again', () => {
    const s = run([
      { type: 'select', index: 0 },
      { type: 'check', attemptId: 'id-1' },
      scored(false),
      { type: 'tryAgain' },
    ])
    expect(s).toMatchObject({ phase: 'question', selected: null, attemptId: null })
    expect(
      run(
        [
          { type: 'select', index: 1 },
          { type: 'check', attemptId: 'id-2' },
        ],
        s,
      ).attemptId,
    ).toBe('id-2')
  })

  it('shows no saved mark until the server confirms it (E01-REQ-12.3)', () => {
    const pending = run([
      { type: 'select', index: 1 },
      { type: 'check', attemptId: 'id-1' },
    ])
    expect(pending.saved).toBe(false)
    const unsaved = run([scored(true, false)], pending)
    expect(unsaved).toMatchObject({ phase: 'save-failed', saved: false, outcome: 'correct' })
    expect(run([{ type: 'saved', quizComplete: true }], unsaved)).toMatchObject({
      phase: 'correct',
      saved: true,
      quizComplete: true,
    })
  })

  it('keeps a wrong result when the save fails and returns to it after saving (E01-REQ-18.2)', () => {
    const s = run([
      { type: 'select', index: 0 },
      { type: 'check', attemptId: 'id-1' },
      scored(false, false),
      { type: 'saved', quizComplete: false },
    ])
    expect(s).toMatchObject({ phase: 'wrong', saved: true, feedback: 'why' })
  })
})
