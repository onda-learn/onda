'use client'

import { useEffect, useId, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { MiniButton, Field } from '@/features/lessons/components/draft-fields'
import { QuestionFields } from '@/features/lessons/components/question-fields'
import { SlideFields } from '@/features/lessons/components/slide-fields'
import { SlideImageControl, type ImageNotice } from '@/features/lessons/components/slide-image-control'
import {
  isDirty,
  LAYOUTS,
  layoutKey,
  MAX_SLIDES,
  move,
  newQuestion,
  newSlide,
  problems,
  rebase,
  staleExplanations,
  toEdit,
  toParts,
  type EditDraft,
  type Layout,
} from '@/features/lessons/draft-form'
import type { DraftView } from '@/features/lessons/services/draft-view'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import type { DraftParts, SaveResult } from '@/server/lessons/save-draft'
import type { ErrorCode, Result } from '@/server/result'

export type SaveStatus = 'idle' | 'saving' | 'conflict' | 'failed'
// What the screen gives the editor. In the studio, both are stubs.
export type DraftActions = {
  save: (version: number, parts: DraftParts) => Promise<SaveResult | { success: false; error: ErrorCode }>
  reload: () => Promise<void>
  // A file to a slide: asks for a target, sends it, has the server check it. Without it the editor offers no image.
  uploadImage?: (file: File) => Promise<Result<{ fileId: string }>>
}

// The form that changes the draft by hand (E11-REQ-30 to 33). It saves what changed, with the version it read. When the draft
// changes under it, a field the author touched keeps their text and the others take the new one (E11-REQ-32).
export function DraftEditor({
  draft,
  locked,
  actions,
  initialStatus = 'idle',
  initialAttempted = false,
  initialEdit,
  initialImageNotice,
  onSaved,
  onCancel,
}: {
  draft: DraftView
  locked: boolean
  actions: DraftActions
  initialStatus?: SaveStatus
  initialAttempted?: boolean
  initialEdit?: EditDraft
  initialImageNotice?: ImageNotice
  onSaved: () => void
  onCancel: () => void
}) {
  const t = useTranslations('draft')
  const redirectOnLoss = useAccessRedirect()
  const [base, setBase] = useState(draft)
  const [edit, setEdit] = useState<EditDraft>(initialEdit ?? toEdit(draft))
  const [status, setStatus] = useState<SaveStatus>(initialStatus)
  const [attempted, setAttempted] = useState(initialAttempted)
  const [layout, setLayout] = useState<Layout>('points')
  // A picture just chosen shows from the file itself: the server has not saved it on the slide yet, so it has no link.
  const [previews, setPreviews] = useState<Record<string, string>>({})
  useEffect(() => () => Object.values(previews).forEach((u) => URL.revokeObjectURL(u)), [previews])

  if (draft.version !== base.version) {
    setEdit(rebase(edit, base, draft))
    setBase(draft)
  }

  const wrong = problems(edit, base)
  // `prefix` is what `problems` puts before a field's path: `slides.0.` or `question 1 `.
  const bad = (prefix: string) => (path: string) =>
    attempted && wrong.some((w) => w === prefix + path || w.startsWith(`${prefix}${path}.`))
  const dirty = isDirty(edit, base)
  const stale = staleExplanations(edit, base)
  const busy = status === 'saving'
  const off = locked || busy
  const id = useId()

  async function save() {
    if (wrong.length > 0) return setAttempted(true)
    setStatus('saving')
    try {
      const result = await actions.save(base.version, toParts(edit, base))
      if (result.success) return onSaved()
      if (result.error === 'conflict') {
        setStatus('conflict')
        await actions.reload()
        return
      }
      if (redirectOnLoss(result.error)) return
      setStatus(result.error === 'invalid' ? 'idle' : 'failed')
      if (result.error === 'invalid') setAttempted(true)
    } catch {
      setStatus('failed')
    }
  }

  const slides = edit.slides
  const setSlides = (next: EditDraft['slides']) => setEdit({ ...edit, slides: next })
  const setQuestions = (next: EditDraft['questions']) => setEdit({ ...edit, questions: next })
  const layoutName = (l: Layout) => t(layoutKey(l))
  const upload = actions.uploadImage
  const withPreview = upload
    ? async (file: File) => {
        const made = await upload(file)
        if (made.success) setPreviews((p) => ({ ...p, [made.data.fileId]: URL.createObjectURL(file) }))
        return made
      }
    : undefined

  return (
    <form
      aria-label={t('editing')}
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      {locked && <StateNotice>{t('locked')}</StateNotice>}
      {status === 'conflict' && (
        <StateNotice tone="warning" alert>
          {t('conflict')}
        </StateNotice>
      )}
      {status === 'failed' && (
        <StateNotice tone="error" alert>
          {t('saveFailed')}
        </StateNotice>
      )}
      {attempted && wrong.length > 0 && (
        <StateNotice tone="error" alert>
          {t('fixFields')}
        </StateNotice>
      )}

      <section aria-label={t('basics')} className="flex flex-col gap-3">
        <Field
          label={t('fieldLessonTitle')}
          value={edit.title}
          max={120}
          invalid={attempted && wrong.includes('title')}
          disabled={off}
          onChange={(title) => setEdit({ ...edit, title })}
        />
        <Field
          label={t('goal')}
          value={edit.goal}
          max={500}
          multiline
          invalid={attempted && wrong.includes('goal')}
          disabled={off}
          onChange={(goal) => setEdit({ ...edit, goal })}
        />
      </section>

      <section aria-labelledby={`${id}-slides`} className="flex flex-col gap-3">
        <h3 id={`${id}-slides`} className="text-lg font-bold">
          {t('slides')}
        </h3>
        {slides.length === 0 && <p className="text-base text-muted">{t('noSlides')}</p>}
        <ol className="flex flex-col gap-3">
          {slides.map((slide, i) => (
            <li key={slide.id} className="flex flex-col gap-3 rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h4 className="text-base font-bold">
                  {t('slideHeading', { n: i + 1, layout: layoutName(slide.layout) })}
                </h4>
                {!off && (
                  <div className="flex">
                    <MiniButton
                      label={t('moveUp', { name: t('slideName', { n: i + 1 }) })}
                      disabled={i === 0}
                      onClick={() => setSlides(move(slides, i, -1))}
                    >
                      <span aria-hidden>↑</span>
                    </MiniButton>
                    <MiniButton
                      label={t('moveDown', { name: t('slideName', { n: i + 1 }) })}
                      disabled={i === slides.length - 1}
                      onClick={() => setSlides(move(slides, i, 1))}
                    >
                      <span aria-hidden>↓</span>
                    </MiniButton>
                    <MiniButton
                      label={t('deleteItem', { name: t('slideName', { n: i + 1 }) })}
                      danger
                      onClick={() => setSlides(slides.filter((_, j) => j !== i))}
                    >
                      {t('delete')}
                    </MiniButton>
                  </div>
                )}
              </div>
              <SlideFields
                slide={slide}
                n={i + 1}
                bad={bad(`slides.${i}.`)}
                disabled={off}
                onChange={(next) => setSlides(slides.map((s, j) => (j === i ? next : s)))}
                image={
                  <SlideImageControl
                    slide={slide}
                    n={i + 1}
                    url={slide.image ? (previews[slide.image.file_id] ?? draft.imageUrls[slide.id]) : undefined}
                    upload={withPreview}
                    initialNotice={i === 0 ? initialImageNotice : undefined}
                    bad={bad(`slides.${i}.`)('image')}
                    disabled={off}
                    onChange={(next) => setSlides(slides.map((s, j) => (j === i ? next : s)))}
                  />
                }
              />
            </li>
          ))}
        </ol>
        {!off &&
          (slides.length < MAX_SLIDES ? (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={`${id}-layout`} className="text-sm font-bold">
                {t('newSlideLayout')}
              </label>
              <select
                id={`${id}-layout`}
                value={layout}
                onChange={(e) => setLayout(e.target.value as Layout)}
                className="min-h-11 rounded-lg border-2 border-line bg-surface px-2 text-base"
              >
                {LAYOUTS.map((l) => (
                  <option key={l} value={l}>
                    {layoutName(l)}
                  </option>
                ))}
              </select>
              <MiniButton label={t('addSlide')} onClick={() => setSlides([...slides, newSlide(layout)])}>
                {t('add')}
              </MiniButton>
            </div>
          ) : (
            <p className="text-sm text-muted">{t('limitSlides', { max: MAX_SLIDES })}</p>
          ))}
      </section>

      <section aria-labelledby={`${id}-quiz`} className="flex flex-col gap-3">
        <h3 id={`${id}-quiz`} className="text-lg font-bold">
          {t('quiz')}
        </h3>
        {edit.questions.length === 0 && <p className="text-base text-muted">{t('noQuiz')}</p>}
        <ol className="flex flex-col gap-3">
          {edit.questions.map((q, i) => (
            <li key={q.id} className="flex flex-col gap-3 rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h4 className="text-base font-bold">{t('question', { n: i + 1 })}</h4>
                {!off && (
                  <div className="flex">
                    <MiniButton
                      label={t('moveUp', { name: t('question', { n: i + 1 }) })}
                      disabled={i === 0}
                      onClick={() => setQuestions(move(edit.questions, i, -1))}
                    >
                      <span aria-hidden>↑</span>
                    </MiniButton>
                    <MiniButton
                      label={t('moveDown', { name: t('question', { n: i + 1 }) })}
                      disabled={i === edit.questions.length - 1}
                      onClick={() => setQuestions(move(edit.questions, i, 1))}
                    >
                      <span aria-hidden>↓</span>
                    </MiniButton>
                    <MiniButton
                      label={t('deleteItem', { name: t('question', { n: i + 1 }) })}
                      danger
                      onClick={() => setQuestions(edit.questions.filter((_, j) => j !== i))}
                    >
                      {t('delete')}
                    </MiniButton>
                  </div>
                )}
              </div>
              <QuestionFields
                question={q}
                n={i + 1}
                stale={stale.has(q.id)}
                bad={bad(`question ${i + 1} `)}
                disabled={off}
                onChange={(next) => setQuestions(edit.questions.map((x, j) => (j === i ? next : x)))}
              />
            </li>
          ))}
        </ol>
        {!off && (
          <MiniButton label={t('addQuestion')} onClick={() => setQuestions([...edit.questions, newQuestion()])}>
            {t('add')}
          </MiniButton>
        )}
      </section>

      <div className="sticky bottom-0 z-10 flex flex-col gap-1 bg-surface pb-1 pt-3 shadow-[0_-8px_8px_-4px_var(--color-surface)]">
        <PrimaryAction submit disabled={off || !dirty}>
          {busy ? t('saving') : t('save')}
        </PrimaryAction>
        <QuietAction onClick={onCancel}>{dirty ? t('discard') : t('close')}</QuietAction>
      </div>
    </form>
  )
}
