import { useTranslations } from 'next-intl'
import { drafted } from '../draft/_data/draft'
import { MayChat } from '@/features/companion/components/may-chat'
import { LessonFinish } from '@/features/learning/components/lesson-finish'
import { LessonSummary } from '@/features/learning/components/lesson-summary'
import { LessonFrame } from '../_lib/lesson-frame'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf, type StateOf } from '../screens'
import { lesson } from '../video/_data/lesson'
import { examples, type NextState } from './_data/next'
import { rewards } from './_data/summary'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('summary'), (await searchParams).state)
  return isNext(state) ? <NextSummary state={state} /> : <Summary state={state} />
}

const isNext = (state: StateOf<'summary'>): state is NextState => state === 'next' || state.startsWith('next-')

// Proposal: the next lesson is the main action. Production shows the states of `Summary` below until it is wired.
function NextSummary({ state }: { state: NextState }) {
  const t = useTranslations('summary')
  const { title, finishedCourse, ...example } = examples[state]
  const preview = state === 'next-preview'
  const may = state === 'next-no-may' ? null : cardFor('summary', 'complete', 'complete')
  return (
    <LessonFrame kind="summary" state={preview ? 'preview' : state}>
      <LessonFinish
        {...example}
        headline={
          finishedCourse
            ? t('courseHeadline', { title: finishedCourse })
            : t('headline', { title: preview ? drafted.title : title })
        }
        homeHref="/studio/home"
        oceanHref={example.rewards?.lesson ? '/studio/ocean?state=new-coral' : '/studio/ocean?state=small'}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}

function Summary({ state }: { state: Exclude<StateOf<'summary'>, NextState> }) {
  const t = useTranslations('summary')
  const reward =
    state === 'preview'
      ? null
      : state === 'standalone'
        ? rewards['lesson-only']
        : rewards[state === 'card' || state === 'role-play' ? 'complete' : state]
  const earned = !!reward?.lesson
  const may = cardFor('summary', state, 'complete')
  return (
    <LessonFrame kind="summary" state={state}>
      <LessonSummary
        summary={{ headline: t('headline', { title: state === 'preview' ? drafted.title : lesson.lessonTitle }) }}
        homeHref="/studio/home"
        reviewHref="/studio/review?state=list"
        oceanHref={earned ? '/studio/ocean?state=new-coral' : '/studio/ocean?state=small'}
        mapHref={
          state === 'standalone' || state === 'preview'
            ? null
            : earned
              ? '/studio/course-map?state=travel'
              : '/studio/course-map'
        }
        rewards={reward}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}
