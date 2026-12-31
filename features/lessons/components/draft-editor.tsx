'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { MiniButton, Field } from '@/features/lessons/components/draft-fields'
import type { ReferenceActions } from '@/features/lessons/components/draft-references'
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
  type EditLabels,
  type Layout,
} from '@/features/lessons/draft-form'
import type { DraftView } from '@/features/lessons/services/draft-view'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { activityLabelLimits, MAX_QUESTIONS_SHOWN } from '@/server/lessons/lesson-content'
import type { DraftParts, SaveResult } from '@/server/lessons/save-draft'
import type { ErrorCode, Result } from '@/server/result'

export type SaveStatus = 'idle' | 'saving' | 'conflict' | 'failed'
// What the screen gives the editor. In the studio, both are stubs.
export type DraftActions = ReferenceActions & {
  save: (version: number, parts: DraftParts) => Promise<SaveResult | { success: false; error: ErrorCode }>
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
  const { base, edit, setEdit } = useRebasedEdit(draft, initialEdit)
  const { previews, upload } = useImagePreviews(actions.uploadImage)
  const wrong = problems(edit, base)
  const { status, attempted, save } = useDraftSave({
    base,
    edit,
    wrong,
    actions,
    onSaved,
    initialStatus,
    initialAttempted,
  })

  // The problems the form marks: none before a save is tried.
  const marked = attempted ? wrong : []
  // `prefix` is what `problems` puts before a field's path: `slides.0.` or `question 1 `.
  const bad = (prefix: string) => (path: string) =>
    marked.some((w) => w === prefix + path || w.startsWith(`${prefix}${path}.`))
  const dirty = isDirty(edit, base)
  const busy = status === 'saving'
  const off = locked || busy
  const id = useId()

  return (
    // react-doctor-disable-next-line react-doctor/no-prevent-default -- the form needs its client handler for the pending and error states
    <form
      aria-label={t('editing')}
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <DraftNotices locked={locked} status={status} unfixed={marked.length > 0} />
      <BasicsSection edit={edit} marked={marked} off={off} onChange={setEdit} />
      <SlidesSection
        id={id}
        slides={edit.slides}
        label={edit.labels.slides}
        onLabel={(slides) => setEdit({ ...edit, labels: { ...edit.labels, slides } })}
        previews={previews}
        imageUrls={draft.imageUrls}
        upload={upload}
        initialImageNotice={initialImageNotice}
        bad={bad}
        off={off}
        onChange={(slides) => setEdit({ ...edit, slides })}
      />
      <QuizSection
        id={id}
        questions={edit.questions}
        label={edit.labels.quiz}
        onLabel={(quiz) => setEdit({ ...edit, labels: { ...edit.labels, quiz } })}
        shown={edit.questionsShown}
        onShown={(questionsShown) => setEdit({ ...edit, questionsShown })}
        stale={staleExplanations(edit, base)}
        bad={bad}
        off={off}
        onChange={(questions) => setEdit({ ...edit, questions })}
      />

      <div className="sticky bottom-0 z-10 flex flex-col gap-1 bg-surface pb-1 pt-3 shadow-[0_-8px_8px_-4px_var(--color-surface)]">
        <PrimaryAction submit disabled={off || !dirty}>
          {busy ? t('saving') : t('save')}
        </PrimaryAction>
        <QuietAction onClick={onCancel}>{dirty ? t('discard') : t('close')}</QuietAction>
      </div>
    </form>
  )
}

// What the author types, over the version of the draft it started from.
function useRebasedEdit(draft: DraftView, initialEdit?: EditDraft) {
  const [base, setBase] = useState(draft)
  const [edit, setEdit] = useState<EditDraft>(initialEdit ?? toEdit(draft))

  if (draft.version !== base.version) {
    setEdit(rebase(edit, base, draft))
    setBase(draft)
  }
  return { base, edit, setEdit }
}

// A picture just chosen shows from the file itself: the server has not saved it on the slide yet, so it has no link.
function useImagePreviews(uploadImage: DraftActions['uploadImage']) {
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const urls = useRef(new Set<string>())
  const mounted = useRef(true)
  // Revoked only when the editor unmounts: until then any of them can still be on screen.
  useEffect(() => {
    mounted.current = true
    const made = urls.current
    return () => {
      mounted.current = false
      made.forEach((url) => URL.revokeObjectURL(url))
      made.clear()
    }
  }, [])

  const upload = uploadImage
    ? async (file: File) => {
        const result = await uploadImage(file)
        // An upload can end after the editor closed: nothing would revoke a URL made then.
        if (result.success && mounted.current) {
          // react-doctor-disable-next-line react-doctor/no-create-object-url-without-revoke -- the unmount effect above revokes it
          const url = URL.createObjectURL(file)
          urls.current.add(url)
          setPreviews((p) => ({ ...p, [result.data.fileId]: url }))
        }
        return result
      }
    : undefined
  return { previews, upload }
}

function useDraftSave({
  base,
  edit,
  wrong,
  actions,
  onSaved,
  initialStatus,
  initialAttempted,
}: {
  base: DraftView
  edit: EditDraft
  wrong: string[]
  actions: DraftActions
  onSaved: () => void
  initialStatus: SaveStatus
  initialAttempted: boolean
}) {
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<SaveStatus>(initialStatus)
  const [attempted, setAttempted] = useState(initialAttempted)

  async function save() {
    if (wrong.length > 0) return setAttempted(true)
    setStatus('saving')
    try {
      const result = await actions.save(base.version, toParts(edit, base))
      if (result.success) return onSaved()
      if (result.error === 'conflict') {
        // Save stays off until the new version is here: an earlier click would send the old one and conflict again.
        await actions.reload()
        setStatus('conflict')
        return
      }
      if (redirectOnLoss(result.error)) return
      setStatus(result.error === 'invalid' ? 'idle' : 'failed')
      if (result.error === 'invalid') setAttempted(true)
    } catch {
      setStatus('failed')
    }
  }
  return { status, attempted, save }
}

function DraftNotices({ locked, status, unfixed }: { locked: boolean; status: SaveStatus; unfixed: boolean }) {
  const t = useTranslations('draft')
  return (
    <>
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
      {unfixed && (
        <StateNotice tone="error" alert>
          {t('fixFields')}
        </StateNotice>
      )}
    </>
  )
}

function BasicsSection({
  edit,
  marked,
  off,
  onChange,
}: {
  edit: EditDraft
  marked: string[]
  off: boolean
  onChange: (edit: EditDraft) => void
}) {
  const t = useTranslations('draft')
  return (
    <section aria-label={t('basics')} className="flex flex-col gap-3">
      <Field
        label={t('fieldLessonTitle')}
        value={edit.title}
        max={120}
        invalid={marked.includes('title')}
        disabled={off}
        onChange={(title) => onChange({ ...edit, title })}
      />
      <Field
        label={t('goal')}
        value={edit.goal}
        max={500}
        multiline
        invalid={marked.includes('goal')}
        disabled={off}
        onChange={(goal) => onChange({ ...edit, goal })}
      />
    </section>
  )
}

// The optional name and short description of one part, and whether a learner may skip it.
function LabelFields({
  label,
  bad,
  off,
  onChange,
}: {
  label: EditLabels['slides']
  bad: (path: string) => boolean
  off: boolean
  onChange: (label: EditLabels['slides']) => void
}) {
  const t = useTranslations('draft')
  const hint = useId()
  return (
    <>
      <Field
        label={t('fieldPartTitle')}
        value={label.title}
        max={activityLabelLimits.title}
        invalid={bad('title')}
        disabled={off}
        onChange={(title) => onChange({ ...label, title })}
      />
      <Field
        label={t('fieldPartDescription')}
        value={label.description}
        max={activityLabelLimits.description}
        multiline
        invalid={bad('description')}
        disabled={off}
        onChange={(description) => onChange({ ...label, description })}
      />
      <div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
          <input
            type="checkbox"
            checked={label.optional}
            disabled={off}
            aria-describedby={hint}
            onChange={(e) => onChange({ ...label, optional: e.target.checked })}
            className="size-5 accent-primary"
          />
          {t('optional')}
        </label>
        <p id={hint} className="text-sm text-muted">
          {t('optionalHint')}
        </p>
      </div>
    </>
  )
}

// How many questions one visit asks. A stored number above the questions stays offered.
function QuestionsShown({
  id,
  total,
  value,
  off,
  onChange,
}: {
  id: string
  total: number
  value: number
  off: boolean
  onChange: (value: number) => void
}) {
  const t = useTranslations('draft')
  const length = Math.min(Math.max(total, value), MAX_QUESTIONS_SHOWN)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={`${id}-questions-shown`} className="text-sm font-bold">
        {t('fieldQuestionsShown')}
      </label>
      <select
        id={`${id}-questions-shown`}
        aria-describedby={`${id}-questions-shown-hint`}
        value={value}
        disabled={off}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-11 rounded-lg border-2 border-line bg-surface px-2 text-base"
      >
        {Array.from({ length }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
      <p id={`${id}-questions-shown-hint`} className="w-full text-sm text-muted">
        {t('questionsShownHint')}
      </p>
    </div>
  )
}

// Move up, move down and delete for one slide or question.
function ItemControls<T>({
  name,
  items,
  index,
  onChange,
}: {
  name: string
  items: T[]
  index: number
  onChange: (items: T[]) => void
}) {
  const t = useTranslations('draft')
  return (
    <div className="flex">
      <MiniButton label={t('moveUp', { name })} disabled={index === 0} onClick={() => onChange(move(items, index, -1))}>
        <span aria-hidden>↑</span>
      </MiniButton>
      <MiniButton
        label={t('moveDown', { name })}
        disabled={index === items.length - 1}
        onClick={() => onChange(move(items, index, 1))}
      >
        <span aria-hidden>↓</span>
      </MiniButton>
      <MiniButton
        label={t('deleteItem', { name })}
        danger
        onClick={() => onChange(items.filter((_, j) => j !== index))}
      >
        {t('delete')}
      </MiniButton>
    </div>
  )
}

function SlidesSection({
  id,
  slides,
  label,
  onLabel,
  previews,
  imageUrls,
  upload,
  initialImageNotice,
  bad,
  off,
  onChange,
}: {
  id: string
  slides: EditDraft['slides']
  label: EditLabels['slides']
  onLabel: (label: EditLabels['slides']) => void
  previews: Record<string, string>
  imageUrls: DraftView['imageUrls']
  upload: DraftActions['uploadImage']
  initialImageNotice?: ImageNotice
  bad: (prefix: string) => (path: string) => boolean
  off: boolean
  onChange: (slides: EditDraft['slides']) => void
}) {
  const t = useTranslations('draft')
  return (
    <section aria-labelledby={`${id}-slides`} className="flex flex-col gap-3">
      <h3 id={`${id}-slides`} className="text-lg font-bold">
        {t('slides')}
      </h3>
      {slides.length > 0 && <LabelFields label={label} bad={bad('labels.slides.')} off={off} onChange={onLabel} />}
      {slides.length === 0 && <p className="text-base text-muted">{t('noSlides')}</p>}
      <ol className="flex flex-col gap-3">
        {slides.map((slide, i) => {
          const change = (next: typeof slide) => onChange(slides.map((s, j) => (j === i ? next : s)))
          return (
            <li key={slide.id} className="flex flex-col gap-3 rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h4 className="text-base font-bold">
                  {t('slideHeading', { n: i + 1, layout: t(layoutKey(slide.layout)) })}
                </h4>
                {!off && (
                  <ItemControls name={t('slideName', { n: i + 1 })} items={slides} index={i} onChange={onChange} />
                )}
              </div>
              <SlideFields
                slide={slide}
                n={i + 1}
                bad={bad(`slides.${i}.`)}
                disabled={off}
                onChange={change}
                image={
                  <SlideImageControl
                    slide={slide}
                    n={i + 1}
                    url={slide.image ? (previews[slide.image.file_id] ?? imageUrls[slide.id]) : undefined}
                    upload={upload}
                    initialNotice={i === 0 ? initialImageNotice : undefined}
                    bad={bad(`slides.${i}.`)('image')}
                    disabled={off}
                    onChange={change}
                  />
                }
              />
            </li>
          )
        })}
      </ol>
      <AddSlide id={id} count={slides.length} off={off} onAdd={(layout) => onChange([...slides, newSlide(layout)])} />
    </section>
  )
}

// Stays mounted while the editor is locked or full, so the chosen layout is kept.
function AddSlide({
  id,
  count,
  off,
  onAdd,
}: {
  id: string
  count: number
  off: boolean
  onAdd: (layout: Layout) => void
}) {
  const t = useTranslations('draft')
  const [layout, setLayout] = useState<Layout>('points')
  if (off) return null
  if (count >= MAX_SLIDES) return <p className="text-sm text-muted">{t('limitSlides', { max: MAX_SLIDES })}</p>
  return (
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
            {t(layoutKey(l))}
          </option>
        ))}
      </select>
      <MiniButton label={t('addSlide')} onClick={() => onAdd(layout)}>
        {t('add')}
      </MiniButton>
    </div>
  )
}

function QuizSection({
  id,
  questions,
  label,
  onLabel,
  shown,
  onShown,
  stale,
  bad,
  off,
  onChange,
}: {
  id: string
  questions: EditDraft['questions']
  label: EditLabels['quiz']
  onLabel: (label: EditLabels['quiz']) => void
  shown: number
  onShown: (shown: number) => void
  stale: ReturnType<typeof staleExplanations>
  bad: (prefix: string) => (path: string) => boolean
  off: boolean
  onChange: (questions: EditDraft['questions']) => void
}) {
  const t = useTranslations('draft')
  return (
    <section aria-labelledby={`${id}-quiz`} className="flex flex-col gap-3">
      <h3 id={`${id}-quiz`} className="text-lg font-bold">
        {t('quiz')}
      </h3>
      {questions.length > 0 && <LabelFields label={label} bad={bad('labels.quiz.')} off={off} onChange={onLabel} />}
      {questions.length > 0 && (
        <QuestionsShown id={id} total={questions.length} value={shown} off={off} onChange={onShown} />
      )}
      {questions.length === 0 && <p className="text-base text-muted">{t('noQuiz')}</p>}
      <ol className="flex flex-col gap-3">
        {questions.map((q, i) => (
          <li key={q.id} className="flex flex-col gap-3 rounded-lg border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h4 className="text-base font-bold">{t('question', { n: i + 1 })}</h4>
              {!off && (
                <ItemControls name={t('question', { n: i + 1 })} items={questions} index={i} onChange={onChange} />
              )}
            </div>
            <QuestionFields
              question={q}
              n={i + 1}
              stale={stale.has(q.id)}
              bad={bad(`question ${i + 1} `)}
              disabled={off}
              onChange={(next) => onChange(questions.map((x, j) => (j === i ? next : x)))}
            />
          </li>
        ))}
      </ol>
      {!off && (
        <MiniButton label={t('addQuestion')} onClick={() => onChange([...questions, newQuestion()])}>
          {t('add')}
        </MiniButton>
      )}
    </section>
  )
}
