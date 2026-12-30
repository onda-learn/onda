import { ScreenShell } from '@/features/shared/components/screen-shell'
import { pickState, type StudioProps } from '../_lib/pick-state'
import { statesOf } from '../screens'
import { DraftMock } from './_components/draft-mock'
import { toEdit } from '@/features/lessons/draft-form'
import {
  afterDraft,
  drafted,
  empty,
  fullReferences,
  interviewing,
  noQuiz,
  withImage,
  withReferences,
} from './_data/draft'

// The conversation and the draft of a lesson Mây helps write. `draft-tab` is the phone with the draft in front; wide shows both.
export default async function Page({ searchParams }: StudioProps) {
  const state = pickState(statesOf('draft'), (await searchParams).state)
  return (
    <ScreenShell width="wide" homeLink={false}>
      {state === 'empty' && <DraftMock key={state} draft={empty} items={[]} status="idle" />}
      {state === 'interviewing' && <DraftMock key={state} draft={empty} items={interviewing} status="idle" />}
      {state === 'drafted' && <DraftMock key={state} draft={drafted} items={afterDraft} status="idle" />}
      {state === 'draft-tab' && (
        <DraftMock key={state} draft={drafted} items={afterDraft} status="idle" initialTab="draft" />
      )}
      {state === 'not-ready' && (
        <DraftMock key={state} draft={noQuiz} items={afterDraft} status="idle" initialTab="draft" />
      )}
      {state === 'edit' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true }}
        />
      )}
      {state === 'edit-invalid' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{
            editing: true,
            attempted: true,
            edit: {
              ...toEdit(drafted),
              title: '',
              slides: [{ ...drafted.slides[0]!, title: '' } as never, ...drafted.slides.slice(1)],
            },
          }}
        />
      )}
      {state === 'edit-conflict' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true, status: 'conflict', edit: { ...toEdit(drafted), title: 'My own title' } }}
        />
      )}
      {state === 'edit-failed' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true, status: 'failed', edit: { ...toEdit(drafted), title: 'My own title' } }}
        />
      )}
      {state === 'edit-locked' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="replying"
          initialTab="draft"
          start={{ editing: true }}
        />
      )}
      {state === 'image' && (
        <DraftMock key={state} draft={withImage} items={afterDraft} status="idle" initialTab="draft" />
      )}
      {state === 'edit-image' && (
        <DraftMock
          key={state}
          draft={withImage}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true }}
        />
      )}
      {state === 'edit-image-type' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true, imageNotice: 'type' }}
        />
      )}
      {state === 'edit-image-size' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true, imageNotice: 'size' }}
        />
      )}
      {state === 'edit-image-daily' && (
        <DraftMock
          key={state}
          draft={drafted}
          items={afterDraft}
          status="idle"
          initialTab="draft"
          start={{ editing: true, imageNotice: 'daily_limit' }}
        />
      )}
      {state === 'running' && (
        <DraftMock
          key={state}
          draft={empty}
          items={[...interviewing, { id: 'm5', kind: 'learner', text: 'Go ahead and write it.' }]}
          status="replying"
        />
      )}
      {state === 'failed' && (
        <DraftMock
          key={state}
          draft={empty}
          items={[...interviewing, { id: 'm5', kind: 'learner', text: 'Go ahead and write it.' }]}
          status="failed"
        />
      )}
      {state === 'update' && (
        <DraftMock
          key={state}
          draft={{ ...drafted, updates: drafted.id }}
          items={[]}
          status="idle"
          initialTab="draft"
        />
      )}
      {state === 'references-none' && (
        <DraftMock key={state} draft={empty} items={[]} status="idle" initialTab="draft" />
      )}
      {state === 'references' && (
        <DraftMock key={state} draft={withReferences} items={[]} status="idle" initialTab="draft" />
      )}
      {state === 'references-form' && (
        <DraftMock
          key={state}
          draft={withReferences}
          items={[]}
          status="idle"
          initialTab="draft"
          start={{ reference: { open: 'new' } }}
        />
      )}
      {state === 'references-reading' && (
        <DraftMock
          key={state}
          draft={withReferences}
          items={[]}
          status="idle"
          initialTab="draft"
          start={{ reference: { open: 'new', reading: true } }}
        />
      )}
      {state === 'references-file-error' && (
        <DraftMock
          key={state}
          draft={withReferences}
          items={[]}
          status="idle"
          initialTab="draft"
          start={{ reference: { open: 'new', fileError: 'file_no_text' } }}
        />
      )}
      {state === 'references-limit' && (
        <DraftMock key={state} draft={fullReferences} items={[]} status="idle" initialTab="draft" />
      )}
      {state === 'references-locked' && (
        <DraftMock key={state} draft={withReferences} items={[]} status="replying" initialTab="draft" />
      )}
    </ScreenShell>
  )
}
