import { useTranslations } from 'next-intl'
import { CourseQuizDone } from '@/features/learning/components/course-quiz-done'
import { QuizView } from '@/features/learning/components/quiz-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf, type StateOf } from '../screens'
import { courseQuestion } from './_data/quiz'

const MAP = '/studio/course-map?state=complete'

function Mock({ state }: { state: StateOf<'course-quiz'> }) {
  const t = useTranslations('courseQuiz')
  return (
    <ScreenShell exitHref={MAP} exitLabel={t('toMap')}>
      {state === 'done' || state === 'done-chest' ? (
        <CourseQuizDone
          mapHref={MAP}
          againHref="/studio/course-quiz"
          chestHref={state === 'done-chest' ? '/studio/course-treasure' : null}
        />
      ) : (
        <QuizView
          quiz={courseQuestion}
          phase="question"
          selectedIndex={null}
          replayHref="/studio/video"
          nextHref="/studio/course-quiz?state=done"
        />
      )}
    </ScreenShell>
  )
}

export default async function Page({ searchParams }: StudioProps) {
  return <Mock state={pickState(statesOf('course-quiz'), (await searchParams).state)} />
}
