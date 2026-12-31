import { drafted } from '../draft/_data/draft'
import { MayChat } from '@/features/companion/components/may-chat'
import { activityHrefs, previewHrefs } from '../_lib/activities'
import { LessonFrame } from '../_lib/lesson-frame'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { cardFor } from '../may/_data/may'
import { statesOf } from '../screens'
import { SlidesMock } from './_components/slides-mock'
import { lesson, slides, START } from './_data/slides'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('slides'), (await searchParams).state)
  const preview = state === 'preview'
  const hrefs = preview ? previewHrefs : activityHrefs
  const may = cardFor('slides', state, 'title')
  return (
    <LessonFrame kind="slides" state={state}>
      <SlidesMock
        key={state}
        lesson={{
          ...lesson,
          lessonTitle: preview ? drafted.title : lesson.lessonTitle,
          activityCount: hrefs.length,
          activityHrefs: hrefs,
          completed: hrefs.map(() => false),
          activityOptional: state === 'optional',
          ...(preview && {
            activityTitle: drafted.labels.slides!.title,
            activityDescription: drafted.labels.slides!.description,
            activityTitles: [drafted.labels.slides!.title, drafted.labels.quiz!.title],
          }),
        }}
        nextHref={state === 'video-left' ? '/studio/summary' : hrefs[1]!}
        skipHref={state === 'optional' ? hrefs[1] : undefined}
        left={state === 'video-left' ? { kind: 'video', here: false } : undefined}
        slides={preview ? drafted.slides : slides}
        start={START[state] ?? 0}
        saveFailed={state === 'save-failed'}
        companion={may && <MayChat key={state} {...may} />}
      />
    </LessonFrame>
  )
}
