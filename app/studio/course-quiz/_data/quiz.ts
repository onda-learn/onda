import type { QuizData } from '@/features/learning/components/quiz-view'
import { quiz } from '../../quiz/_data/quiz'

// A question in the middle of a course quiz: the count covers the whole draw.
export const courseQuestion: QuizData = { ...quiz, questionIndex: 3, questionCount: 8 }
