import { useTranslations } from 'next-intl'
import { drafted } from '../draft/_data/draft'
import { MayChat } from '@/features/companion/components/may-chat'
import { LessonSummary } from '@/features/learning/components/lesson-summary'
import { LessonFrame } from '../_lib/lesson-frame'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf, type StateOf } from '../screens'
import { lesson } from '../video/_data/lesson'
import { rewards } from './_data/summary'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('summary'), (await searchParams).state)
  return <Summary state={state} />
}

function Summary({ state }: { state: StateOf<'summary'> }) {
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
        offers={
          state === 'complete'
            ? [{ id: 'sample', title: 'Everyday conversations', href: '/studio/course-treasure' }]
            : []
        }
        rewards={reward}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}
