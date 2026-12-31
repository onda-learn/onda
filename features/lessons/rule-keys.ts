import type { PublicationRule } from '@/server/lessons/validate-lesson-for-publication'

// Message keys of the publication rules, in the order the rules are checked.
export const RULE_KEYS = {
  lesson_title: 'ruleLessonTitle',
  lesson_goal: 'ruleLessonGoal',
  lesson_has_video_or_slides: 'ruleLessonHasVideoOrSlides',
  lesson_has_quiz: 'ruleLessonHasQuiz',
  lesson_has_required: 'ruleLessonHasRequired',
  video_source: 'ruleVideoSource',
  quiz_has_question: 'ruleQuizHasQuestion',
  question_two_choices: 'ruleQuestionTwoChoices',
  question_one_correct: 'ruleQuestionOneCorrect',
  question_choice_explanations: 'ruleQuestionChoiceExplanations',
  content_shape: 'ruleContentShape',
  slide_image: 'ruleSlideImage',
} as const satisfies Record<PublicationRule, string>
