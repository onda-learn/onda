import { drafted } from '../draft/_data/draft'
import { ActivityLabel } from '@/features/learning/components/activity-label'
import { ActivityProgress } from '@/features/learning/components/activity-progress'
import { MayChat } from '@/features/companion/components/may-chat'
import { QuizView } from '@/features/learning/components/quiz-view'
import type { Left } from '@/features/learning/resume'
import type { QuizPhase } from '@/features/learning/quiz-state'
import { activityHrefs, activityTitles, previewHrefs } from '../_lib/activities'
import { LessonFrame } from '../_lib/lesson-frame'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { cardFor } from '../may/_data/may'
import { CORRECT_INDEX, correctFeedback, quiz, WRONG_INDEX, wrongFeedback } from './_data/quiz'

const PHASE: Record<StateOf<'quiz'>, { phase: QuizPhase; selected: number | null; feedback?: string }> = {
  left: { phase: 'question', selected: null },
  optional: { phase: 'question', selected: null },
  preview: { phase: 'question', selected: null },
  question: { phase: 'question', selected: null },
  card: { phase: 'question', selected: null },
  hint: { phase: 'question', selected: null },
  'hint-last': { phase: 'question', selected: null },
  checking: { phase: 'checking', selected: WRONG_INDEX },
  wrong: { phase: 'wrong', selected: WRONG_INDEX, feedback: wrongFeedback },
  correct: { phase: 'correct', selected: CORRECT_INDEX, feedback: correctFeedback },
  offline: { phase: 'offline', selected: CORRECT_INDEX },
  'save-failed': { phase: 'save-failed', selected: CORRECT_INDEX, feedback: correctFeedback },
  'correct-video-left': { phase: 'correct', selected: CORRECT_INDEX, feedback: correctFeedback },
  'wrong-video-left': { phase: 'wrong', selected: WRONG_INDEX, feedback: wrongFeedback },
  'correct-quiz-left': { phase: 'correct', selected: CORRECT_INDEX, feedback: correctFeedback },
  'wrong-quiz-left': { phase: 'wrong', selected: WRONG_INDEX, feedback: wrongFeedback },
}

const videoLeft: Left = { kind: 'video', here: false }
const quizLeft: Left = { kind: 'quiz', here: true }
const LEFT: Partial<Record<StateOf<'quiz'>, Left>> = {
  'correct-video-left': videoLeft,
  'wrong-video-left': videoLeft,
  'correct-quiz-left': quizLeft,
  'wrong-quiz-left': quizLeft,
}

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('quiz'), (await searchParams).state)
  const { phase, selected, feedback } = PHASE[state]
  const preview = state === 'preview'
  const hrefs = preview ? previewHrefs : activityHrefs
  const titles = preview ? [drafted.labels.slides!.title, drafted.labels.quiz!.title] : activityTitles
  const question = drafted.questions[0]!
  const may = cardFor('quiz', state, 'question')
  return (
    <LessonFrame kind="quiz" state={state}>
      <ActivityProgress
        current={hrefs.length}
        total={hrefs.length}
        completed={preview ? [false, false] : [true, true, false]}
        hrefs={hrefs}
        titles={titles}
      />
      <ActivityLabel as="p" title={titles.at(-1)} isOptional={state === 'optional'} className="mb-3" />
      <QuizView
        key={state}
        quiz={
          preview
            ? {
                questionIndex: 1,
                questionCount: Math.min(drafted.questionsShown, drafted.questions.length),
                prompt: question.prompt,
                choices: question.choices.map((c) => c.text),
              }
            : quiz
        }
        phase={phase}
        selectedIndex={selected}
        feedback={feedback}
        replayHref={preview ? '/studio/slides?state=preview' : '/studio/video'}
        nextHref={preview ? '/studio/summary?state=preview' : '/studio/summary'}
        skipHref={state === 'optional' ? '/studio/summary' : undefined}
        left={LEFT[state]}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}
