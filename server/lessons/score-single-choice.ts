import type { SingleChoiceKey, SingleChoiceQuestion } from '@/server/lessons/lesson-content'
import { fail, ok, type Result } from '@/server/result'

// The server's whole scoring rule (INV-8). The result carries the chosen choice's explanation only, never the key.
export function scoreSingleChoice(
  question: SingleChoiceQuestion,
  key: SingleChoiceKey,
  choiceId: string,
): Result<{ isCorrect: boolean; explanation: string }> {
  if (!question.choices.some((c) => c.id === choiceId)) return fail('invalid')
  return ok({ isCorrect: key.correct_choice_id === choiceId, explanation: key.explanations[choiceId] ?? '' })
}
