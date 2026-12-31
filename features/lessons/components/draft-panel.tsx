'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { DraftExtras } from '@/features/lessons/components/draft-extras'
import { DraftReferences, type ReferencesStart } from '@/features/lessons/components/draft-references'
import { DraftEditor, type DraftActions, type SaveStatus } from '@/features/lessons/components/draft-editor'
import type { ImageNotice } from '@/features/lessons/components/slide-image-control'
import { RULE_KEYS } from '@/features/lessons/rule-keys'
import { isBlankDraft, type EditDraft } from '@/features/lessons/draft-form'
import { SlideCard } from '@/features/learning/components/slide-card'
import type { DraftLabel, DraftView } from '@/features/lessons/services/draft-view'
import { StateNotice } from '@/features/shared/components/state-notice'

// What the studio shows first: the editor open, in a state.
export type PanelStart = {
  editing?: boolean
  status?: SaveStatus
  attempted?: boolean
  edit?: EditDraft
  imageNotice?: ImageNotice
  reference?: ReferencesStart
}

// The draft as a learner would see it, with the answer key beside each question (E11-REQ-26). The author reads it, tries it as a
// learner (E11-REQ-34), sees what it still lacks before it can be shared (E11-REQ-35), or changes it by hand (E11-REQ-30).
export function DraftPanel({
  draft,
  locked = false,
  actions,
  previewHref = `/lessons/${draft.id}`,
  start = {},
}: {
  draft: DraftView
  locked?: boolean
  actions: DraftActions
  previewHref?: string
  start?: PanelStart
}) {
  const t = useTranslations('draft')
  const [editing, setEditing] = useState(start.editing ?? false)
  const [saved, setSaved] = useState(false)

  const blank = isBlankDraft(draft)
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={locked}
        onClick={() => {
          setSaved(false)
          setEditing(true)
        }}
        className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-bold text-primary disabled:text-disabled-ink"
      >
        {t('edit')}
      </button>
      {!blank && (
        <a
          href={previewHref}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-bold text-primary"
        >
          {t('preview')}
        </a>
      )}
      {locked && <span className="text-sm text-muted">{t('locked')}</span>}
    </div>
  )
  // The references stay mounted while the editor is open, so what the author typed there is not lost.
  return (
    <div className="flex flex-col gap-6">
      {editing ? (
        <DraftEditor
          draft={draft}
          locked={locked}
          actions={actions}
          initialStatus={start.status}
          initialAttempted={start.attempted}
          initialEdit={start.edit}
          initialImageNotice={start.imageNotice}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setSaved(true)
            setEditing(false)
            void actions.reload()
          }}
        />
      ) : (
        <DraftContent draft={draft} saved={saved} toolbar={toolbar} />
      )}
      <div hidden={editing}>
        <DraftReferences
          references={draft.references}
          version={draft.version}
          locked={locked}
          actions={actions}
          start={start.reference}
        />
      </div>
      {!editing && <DraftExtras flashcards={draft.flashcards} notes={draft.notes} notesHint={t('notesPrivate')} />}
    </div>
  )
}

// What a learner would see, and what the draft still lacks.
function DraftContent({ draft, saved, toolbar }: { draft: DraftView; saved: boolean; toolbar: React.ReactNode }) {
  const t = useTranslations('draft')
  const rules = useTranslations('myLessons')
  if (isBlankDraft(draft)) {
    return (
      <>
        {toolbar}
        <p className="text-base text-muted">{t('empty')}</p>
      </>
    )
  }
  return (
    <>
      {saved && <StateNotice tone="success">{t('saved')}</StateNotice>}
      {toolbar}
      <header>
        <h2 className={`text-xl font-extrabold break-words ${draft.title ? '' : 'text-muted'}`}>
          {draft.title || t('untitled')}
        </h2>
        <p className="mt-1 text-sm font-bold text-muted">{t('goal')}</p>
        <p className={`text-base break-words ${draft.goal ? '' : 'text-muted'}`}>{draft.goal || t('noGoal')}</p>
      </header>

      <section aria-labelledby="draft-ready" className="flex flex-col gap-2 rounded-lg bg-tile p-3.5">
        <h3 id="draft-ready" className="text-base font-bold">
          {t('readyTitle')}
        </h3>
        {draft.unmet.length === 0 ? (
          <p className="text-base">{t('ready')}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {draft.unmet.map((rule) => (
              <li key={rule} data-rule={rule} className="text-base">
                {rules(RULE_KEYS[rule])}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="draft-slides" className="flex flex-col gap-3">
        <h3 id="draft-slides" className="text-lg font-bold">
          {t('slides')}
        </h3>
        <PartLabel label={draft.labels.slides} />
        {draft.slides.length === 0 ? (
          <p className="text-base text-muted">{t('noSlides')}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {draft.slides.map((slide, i) => (
              <li
                key={slide.id}
                className="flex flex-col rounded-lg border border-line p-4"
                aria-label={`${i + 1}/${draft.slides.length}`}
              >
                <SlideCard slide={slide} imageUrl={draft.imageUrls[slide.id]} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="draft-quiz" className="flex flex-col gap-3">
        <h3 id="draft-quiz" className="text-lg font-bold">
          {t('quiz')}
        </h3>
        <PartLabel label={draft.labels.quiz} />
        {draft.questions.length > 1 && (
          <p className="text-base text-muted">
            {t('questionsAsked', {
              shown: Math.min(draft.questionsShown, draft.questions.length),
              total: draft.questions.length,
            })}
          </p>
        )}
        {draft.questions.length === 0 ? (
          <p className="text-base text-muted">{t('noQuiz')}</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {draft.questions.map((q, i) => (
              <li key={q.id} className="rounded-lg border border-line p-4">
                <p className="text-sm font-bold text-muted">{t('question', { n: i + 1 })}</p>
                <p className="text-base font-bold break-words">{q.prompt}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {q.choices.map((c) => (
                    <li
                      key={c.id}
                      data-correct={c.correct || undefined}
                      className={`rounded-md p-3 ${c.correct ? 'bg-success text-success-ink' : 'bg-tile'}`}
                    >
                      <p className="text-base break-words">
                        {c.text}
                        {c.correct && <span className="ml-2 text-sm font-bold">{t('correct')}</span>}
                      </p>
                      {c.explanation && <p className="mt-1 text-sm break-words">{c.explanation}</p>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  )
}

function PartLabel({ label }: { label: DraftLabel | null }) {
  const t = useTranslations('draft')
  if (!label?.title && !label?.description && !label?.optional) return null
  return (
    <div className="break-words">
      {label.title && <p className="text-base font-bold">{label.title}</p>}
      {label.description && <p className="text-base text-muted">{label.description}</p>}
      {label.optional && <p className="text-sm text-muted">{t('optional')}</p>}
    </div>
  )
}
