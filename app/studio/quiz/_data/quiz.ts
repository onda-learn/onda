import type { QuizData } from '@/features/learning/components/quiz-view'

export const quiz: QuizData = {
  questionIndex: 1,
  questionCount: 1,
  prompt: 'A friend is worried about a new project. What do you ask so they say more?',
  choices: [
    'Are you worried about time?',
    'What worries you most about this project?',
    'Have you tried making a plan?',
  ],
}

// What the server returns for the chosen choice.
export const wrongFeedback = '“Time” is a cause you guessed first. Let your friend name what worries them.'
export const correctFeedback = 'You asked about the worry without guessing its cause. Now pause and listen.'

export const WRONG_INDEX = 0
export const CORRECT_INDEX = 1
