import { describe, expect, it } from 'vitest'
import { scoreSingleChoice } from '@/server/lessons/score-single-choice'

const [a, b, c] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
const question = {
  prompt: 'Pick',
  choices: [
    { id: a, text: 'A' },
    { id: b, text: 'B' },
  ],
}
const key = { correct_choice_id: b, explanations: { [a]: 'A is closed', [b]: 'B is open', [c]: 'foreign' } }

// E01-REQ-09.2, 09.3
describe('scoreSingleChoice', () => {
  it('scores the right choice and returns its explanation only', () => {
    expect(scoreSingleChoice(question, key, b)).toEqual({
      success: true,
      data: { isCorrect: true, explanation: 'B is open' },
    })
  })

  it('scores a wrong choice with its own explanation, never the key', () => {
    const r = scoreSingleChoice(question, key, a)
    expect(r).toEqual({ success: true, data: { isCorrect: false, explanation: 'A is closed' } })
    expect(JSON.stringify(r)).not.toContain(b)
  })

  it('refuses a choice of another question with invalid', () => {
    expect(scoreSingleChoice(question, key, c)).toEqual({ success: false, error: 'invalid' })
  })
})
