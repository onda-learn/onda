'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { DraftEditor, type DraftActions, type SaveStatus } from '@/features/lessons/components/draft-editor'
import type { ImageNotice } from '@/features/lessons/components/slide-image-control'
import { RULE_KEYS } from '@/features/lessons/rule-keys'
import { isBlankDraft, type EditDraft } from '@/features/lessons/draft-form'
import { SlideCard } from '@/features/learning/components/slide-card'
import type { DraftView } from '@/features/lessons/services/draft-view'
import { StateNotice } from '@/features/shared/components/state-notice'

// What the studio shows first: the editor open, in a state.
export type PanelStart = {
  editing?: boolean
  status?: SaveStatus
  attempted?: boolean
  edit?: EditDraft
  imageNotice?: ImageNotice
}

// The draft as a learner would see it, with the answer key beside each question (E11-REQ-26). The author reads it, tries it as a
// learner (E11-REQ-34), sees what it still lacks before it can be shared (E11-REQ-35), or changes it by hand (E11-REQ-30).
export function DraftPanel({
  draft,
  locked = false,
  actions,
  start = {},
}: {
  draft: DraftView
  locked?: boolean
  actions: DraftActions
  start?: PanelStart
}) {
  const t = useTranslations('draft')
  const rules = useTranslations('myLessons')
  const [editing, setEditing] = useState(start.editing ?? false)
  const [saved, setSaved] = useState(false)

  if (editing) {
    return (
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
    )
  }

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
          href={`/lessons/${draft.id}`}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-bold text-primary"
        >
          {t('preview')}
        </a>
      )}
      {locked && <span className="text-sm text-muted">{t('locked')}</span>}
    </div>
  )
  if (blank) {
    return (
      <div className="flex flex-col gap-6">
        {toolbar}
        <p className="text-base text-muted">{t('empty')}</p>
        <DraftExtras flashcards={draft.flashcards} notes={draft.notes} />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-6">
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
      <DraftExtras flashcards={draft.flashcards} notes={draft.notes} />
    </div>
  )
}

// Apart from the rest of the lesson: Mây may save these before the draft has a title or a slide.
function DraftExtras({ flashcards, notes }: Pick<DraftView, 'flashcards' | 'notes'>) {
  const t = useTranslations('draft')
  const review = useTranslations('dailyReview')
  return (
    <>
      {flashcards.length > 0 && (
        <section aria-labelledby="draft-flashcards" className="flex flex-col gap-3">
          <h3 id="draft-flashcards" className="text-lg font-bold">
            {t('flashcards')}
          </h3>
          <ol className="flex flex-col gap-3">
            {flashcards.map((card) => (
              <li key={card.id} className="flex flex-col gap-2 rounded-lg border border-line p-4">
                <p className="text-base font-bold break-words whitespace-pre-wrap">{card.front}</p>
                <div className="rounded-md bg-hint p-3">
                  <p className="text-sm font-bold text-primary">{review('answer')}</p>
                  <p className="text-base break-words whitespace-pre-wrap">{card.back}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      {notes.length > 0 && (
        <section aria-labelledby="draft-notes" className="flex flex-col gap-3">
          <div>
            <h3 id="draft-notes" className="text-lg font-bold">
              {t('notes')}
            </h3>
            <p className="text-sm text-muted">{t('notesPrivate')}</p>
          </div>
          <ul className="flex flex-col gap-3">
            {notes.map((note) => (
              <li key={note.id} className="rounded-lg border border-line p-4">
                <p className="text-base break-words whitespace-pre-wrap">{note.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
