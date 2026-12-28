import { useTranslations } from 'next-intl'
import { MayChat } from '@/features/companion/components/may-chat'
import { LessonFinish } from '@/features/learning/components/lesson-finish'
import { LessonFrame } from '../_lib/lesson-frame'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf, type StateOf } from '../screens'
import { examples } from './_data/summary'

export default async function Page({ searchParams }: StudioProps) {
  return <Summary state={pickState(statesOf('summary'), (await searchParams).state)} />
}

function Summary({ state }: { state: StateOf<'summary'> }) {
  const t = useTranslations('summary')
  const { title, finishedCourse, ...example } = examples[state]
  const open = state === 'card' || state === 'role-play'
  const may = state === 'no-may' ? null : cardFor('summary', open ? state : 'next', 'next')
  return (
    <LessonFrame kind="summary" state={state}>
      <LessonFinish
        {...example}
        headline={finishedCourse ? t('courseHeadline', { title: finishedCourse }) : t('headline', { title })}
        chests={finishedCourse ? [{ id: 'chest', title: finishedCourse, href: '/studio/course-treasure' }] : []}
        homeHref="/studio/home"
        againHref="/studio/video"
        oceanHref={example.rewards?.lesson ? '/studio/ocean?state=new-coral' : '/studio/ocean?state=small'}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}
