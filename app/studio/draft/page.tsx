import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { DraftMock } from './_components/draft-mock'
import { MockShareDraft } from './_components/mock-share-draft'
import { afterDraft, drafted, empty, interviewing } from './_data/draft'

// The conversation and the draft of a lesson Mây helps write. `draft-tab` is the phone with the draft in front; wide shows both.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('draft'), (await searchParams).state)
  return (
    <ScreenShell width="wide">
      <MockShareDraft />
      {state === 'empty' && <DraftMock key={state} draft={empty} items={[]} status="idle" />}
      {state === 'interviewing' && <DraftMock key={state} draft={empty} items={interviewing} status="idle" />}
      {state === 'drafted' && <DraftMock key={state} draft={drafted} items={afterDraft} status="idle" />}
      {state === 'draft-tab' && <DraftMock key={state} draft={drafted} items={afterDraft} status="idle" initialTab="draft" />}
      {state === 'running' && <DraftMock key={state} draft={empty} items={[...interviewing, { id: 'm5', kind: 'learner', text: 'Go ahead and write it.' }]} status="replying" />}
      {state === 'failed' && <DraftMock key={state} draft={empty} items={[...interviewing, { id: 'm5', kind: 'learner', text: 'Go ahead and write it.' }]} status="failed" />}
    </ScreenShell>
  )
}
