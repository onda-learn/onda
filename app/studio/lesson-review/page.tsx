import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { keys, lesson, flashcards, notes, references } from './_data/lesson'
import { MockLessonReview } from './mock-review'

export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('lesson-review'), (await searchParams).state)
  return (
    <ScreenShell exitHref="/studio/lessons">
      <MockLessonReview
        key={state}
        lesson={state === 'published' ? { ...lesson, notReviewed: false } : lesson}
        keys={keys}
        flashcards={flashcards}
        notes={notes}
        references={state === 'no-references' ? [] : references}
        waiting={state !== 'published'}
        version={3}
        isUpdate={state === 'update'}
        changed={state === 'changed'}
        deciding={state === 'decline' ? 'decline' : state === 'remove' ? 'remove' : null}
        failed={state === 'failed'}
        lostRight={state === 'revoked'}
      />
    </ScreenShell>
  )
}
