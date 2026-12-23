import type { EarlierAnswer, QuizData } from '@/features/learning/components/quiz-view'
import type { ReviewListLesson } from '@/features/learning/components/review-list-view'

export const review: QuizData = {
  questionIndex: 1,
  questionCount: 1,
  prompt: 'A friend is worried about a new project. What do you ask so they say more?',
  choices: [
    'Are you worried about time?',
    'What worries you most about this project?',
    'Have you tried making a plan?',
  ],
}

// The learner's saved answer from an earlier attempt.
export const earlier: EarlierAnswer = {
  index: 0,
  correct: false,
  feedback: '“Time” is a cause you guessed first. Let your friend name what worries them.',
}

// The explanation after the learner checks the right choice (the "checked" state).
export const checkedFeedback = 'It names the worry itself, so your friend can say more.'

export const reviewLessons: ReviewListLesson[] = [
  {
    id: 'ask-without-leading',
    title: 'Ask without leading',
    questions: [{ id: 'q1', prompt: review.prompt, href: '/studio/review?state=question' }],
  },
]
