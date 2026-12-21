import type { QuizData } from '@/features/learning/components/quiz-view'

export const review: QuizData = {
  questionIndex: 1,
  questionCount: 1,
  prompt: 'A friend is worried about a new project. What do you ask so they say more?',
  choices: ['Are you worried about time?', 'What worries you most about this project?', 'Have you tried making a plan?'],
  wrongFeedback: '“Time” is a cause you guessed first. Let your friend name what worries them.',
  correctFeedback: 'You asked about the worry without guessing its cause. Now pause and listen.',
}

// The learner's saved answer from an earlier attempt.
export const EARLIER_INDEX = 0
