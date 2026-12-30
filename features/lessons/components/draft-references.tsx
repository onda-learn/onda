'use client'

import { useId, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { Field, MiniButton } from '@/features/lessons/components/draft-fields'
import {
  MAX_FILE_BYTES,
  rebaseReference,
  titleFromFile,
  withoutReference,
  withReference,
  type ReferenceInput,
} from '@/features/lessons/reference-form'
import type { DraftReference } from '@/features/lessons/services/lesson-extras'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Dialog, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import { draftLimits } from '@/server/lessons/save-draft'
import type { ErrorCode, Result } from '@/server/result'

export type ReferenceActions = {
  // The whole list, with the version the screen holds.
  saveReferences: (
    version: number,
    references: ReferenceInput[],
  ) => Promise<{ success: true } | { success: false; error: ErrorCode }>
  readFile: (file: File) => Promise<Result<{ text: string }>>
  reload: () => Promise<void>
}

// What the studio shows first.
export type ReferencesStart = { open?: string; reading?: boolean; fileError?: ErrorCode }

const FILE_ERRORS: Partial<Record<ErrorCode, string>> = {
  unsupported_file: 'referenceFileType',
  file_too_large: 'referenceFileSize',
  file_no_text: 'referenceFileNoText',
  file_unreadable: 'referenceFileUnreadable',
  text_too_long: 'referenceFileTooLong',
}

// The author's references (ADR-0051), saved on their own, apart from the editor of the slides and the quiz. `open` is the
// one in the form, or 'new'.
export function DraftReferences({
  references,
  version,
  locked,
  actions,
  start = {},
}: {
  references: DraftReference[]
  version: number
  locked: boolean
  actions: ReferenceActions
  start?: ReferencesStart
}) {
  const t = useTranslations('draft')
  const [open, setOpen] = useState<DraftReference | 'new' | null>(
    start.open === 'new' ? 'new' : (references.find((r) => r.id === start.open) ?? null),
  )
  const [removing, setRemoving] = useState<DraftReference | null>(null)
  const { busy, notice, save, clear } = useReferenceSave(version, actions)

  const show = (next: typeof open) => {
    clear()
    setOpen(next)
  }
  const submit = async (item: ReferenceInput) => {
    if (await save(withReference(references, item))) setOpen(null)
  }
  // Beside the button that was pressed: the form can be far below the heading.
  const alert = notice && (
    <StateNotice tone={notice === 'conflict' ? 'warning' : 'error'} alert>
      {t(notice === 'conflict' ? 'conflict' : 'saveFailed')}
    </StateNotice>
  )
  const form = (initial?: DraftReference) => (
    <ReferenceForm
      initial={initial}
      locked={locked}
      busy={busy}
      readFile={actions.readFile}
      initialReading={start.reading}
      initialFileError={start.fileError}
      alert={alert}
      onSave={(item) => void submit(item)}
      onCancel={() => show(null)}
    />
  )
  // An item that is gone while its form is open keeps its place and its key, so React keeps what the author typed.
  const editing = open === 'new' ? null : open
  const shown = editing && !references.some((r) => r.id === editing.id) ? [...references, editing] : references

  return (
    <section aria-labelledby="draft-references" className="flex flex-col gap-3">
      <div>
        <h3 id="draft-references" className="text-lg font-bold">
          {t('references')}
        </h3>
        <p className="text-sm text-muted">{t('referencesIntro')}</p>
      </div>
      {open === null && alert}
      {shown.length > 0 && (
        <ul className="flex flex-col gap-3">
          {shown.map((r) => (
            <li key={r.id} className="rounded-lg border border-line p-4">
              {editing?.id === r.id ? (
                form(r)
              ) : (
                <ReferenceItem
                  reference={r}
                  actions={open === null}
                  disabled={locked || busy}
                  onEdit={() => show(r)}
                  onDelete={() => {
                    clear()
                    setRemoving(r)
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {open === 'new' && <div className="rounded-lg border border-line p-4">{form()}</div>}
      {open === null && (
        <AddControl locked={locked} full={references.length >= draftLimits.references} onAdd={() => show('new')} />
      )}
      <DeleteDialog
        reference={removing}
        disabled={busy || locked}
        onClose={() => setRemoving(null)}
        onDelete={(r) => void save(withoutReference(references, r.id)).then(() => setRemoving(null))}
      />
    </section>
  )
}

function ReferenceItem({
  reference,
  actions,
  disabled,
  onEdit,
  onDelete,
}: {
  reference: DraftReference
  // Hidden while a form is open, so only one thing changes the list at a time.
  actions: boolean
  disabled: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const t = useTranslations('draft')
  const name = reference.title
  return (
    <>
      <p className="text-base font-bold break-words">{name}</p>
      <p className="line-clamp-2 text-sm break-words text-muted">{reference.text}</p>
      {actions && (
        <div className="mt-1 -ml-2 flex">
          <MiniButton label={t('referenceEdit', { name })} disabled={disabled} onClick={onEdit}>
            {t('referenceEditShort')}
          </MiniButton>
          <MiniButton label={t('referenceDelete', { name })} danger disabled={disabled} onClick={onDelete}>
            {t('delete')}
          </MiniButton>
        </div>
      )}
    </>
  )
}

function DeleteDialog({
  reference,
  disabled,
  onClose,
  onDelete,
}: {
  reference: DraftReference | null
  disabled: boolean
  onClose: () => void
  onDelete: (reference: DraftReference) => void
}) {
  const t = useTranslations('draft')
  const review = useTranslations('lessonReview')
  return (
    <Dialog open={reference !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface p-5">
        <DialogTitle className="text-lg font-bold">{t('referenceDeleteTitle')}</DialogTitle>
        <p className="mt-2 text-base break-words">{t('referenceDeleteBody', { name: reference?.title ?? '' })}</p>
        <div className="mt-4 flex flex-col gap-1">
          <PrimaryAction disabled={disabled} onClick={() => onDelete(reference!)}>
            {t('delete')}
          </PrimaryAction>
          <QuietAction onClick={onClose}>{review('cancel')}</QuietAction>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function AddControl({ locked, full, onAdd }: { locked: boolean; full: boolean; onAdd: () => void }) {
  const t = useTranslations('draft')
  return (
    <>
      <MiniButton label={t('referenceAdd')} disabled={locked || full} onClick={onAdd}>
        {t('referenceAdd')}
      </MiniButton>
      {full && <p className="text-sm text-muted">{t('referenceLimit', { max: draftLimits.references })}</p>}
    </>
  )
}

function useReferenceSave(version: number, actions: ReferenceActions) {
  const redirectOnLoss = useAccessRedirect()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<'conflict' | 'failed' | null>(null)

  async function save(list: ReferenceInput[]) {
    setBusy(true)
    setNotice(null)
    try {
      const result = await actions.saveReferences(version, list)
      // The next save needs the new version, so it waits for the draft.
      if (result.success || result.error === 'conflict') await actions.reload()
      if (result.success) return true
      if (result.error === 'conflict') setNotice('conflict')
      else if (!redirectOnLoss(result.error)) setNotice('failed')
    } catch {
      setNotice('failed')
    } finally {
      setBusy(false)
    }
    return false
  }
  return { busy, notice, save, clear: () => setNotice(null) }
}

// The text of a chosen file goes into the box, never over what the box holds unless the author says so.
function useFileText(
  readFile: ReferenceActions['readFile'],
  write: (change: (form: { title: string; text: string; pending: string | null }) => Partial<FormText>) => void,
  initialReading: boolean,
  initialError: ErrorCode | null,
) {
  const redirectOnLoss = useAccessRedirect()
  const [reading, setReading] = useState(initialReading)
  const [error, setError] = useState<ErrorCode | null>(initialError)

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) return setError('file_too_large')
    setError(null)
    setReading(true)
    try {
      const read = await readFile(file)
      if (read.success) {
        const { text } = read.data
        write((form) => ({
          title: form.title.trim() ? form.title : titleFromFile(file.name),
          ...(form.text.trim() ? { pending: text } : { text }),
        }))
      } else if (!redirectOnLoss(read.error)) setError(read.error)
    } catch {
      setError('unavailable')
    } finally {
      setReading(false)
    }
  }
  return { reading, error, choose }
}

type FormText = { title: string; text: string; pending: string | null }

// What the author typed, and what is wrong with it.
function useFields(initial: DraftReference | undefined, onSave: (item: ReferenceInput) => void) {
  const [form, setForm] = useState<FormText>({ title: initial?.title ?? '', text: initial?.text ?? '', pending: null })
  const [base, setBase] = useState(initial)
  const [attempted, setAttempted] = useState(false)
  if (initial && base && initial !== base) {
    setForm(rebaseReference(form, base, initial))
    setBase(initial)
  }
  const title = form.title.trim()
  const text = form.text.trim()
  return {
    form,
    setForm,
    blank: { title: attempted && !title, text: attempted && !text },
    long: text.length > draftLimits.referenceChars,
    dirty: form.title !== (initial?.title ?? '') || form.text !== (initial?.text ?? ''),
    submit: (e: React.FormEvent) => {
      e.preventDefault()
      if (!title || !text) return setAttempted(true)
      onSave({ id: initial?.id, title, text })
    },
  }
}

function ReferenceForm({
  initial,
  locked,
  busy,
  readFile,
  initialReading = false,
  initialFileError,
  alert,
  onSave,
  onCancel,
}: {
  initial?: DraftReference
  locked: boolean
  busy: boolean
  readFile: ReferenceActions['readFile']
  initialReading?: boolean
  initialFileError?: ErrorCode
  alert: React.ReactNode
  onSave: (item: ReferenceInput) => void
  onCancel: () => void
}) {
  const t = useTranslations('draft')
  const { form, setForm, blank, long, dirty, submit } = useFields(initial, onSave)
  const file = useFileText(
    readFile,
    (change) => setForm((f) => ({ ...f, ...change(f) })),
    initialReading,
    initialFileError ?? null,
  )
  const { title, text, pending } = form
  const off = locked || busy

  return (
    // react-doctor-disable-next-line react-doctor/no-prevent-default -- the form needs its client handler for the pending and error states
    <form aria-label={t('referenceForm')} className="flex flex-col gap-3" onSubmit={submit}>
      {(blank.title || blank.text) && (
        <StateNotice tone="error" alert>
          {t('fixFields')}
        </StateNotice>
      )}
      <FilePicker disabled={off} reading={file.reading} error={file.error} onChoose={(i) => void file.choose(i)} />
      {pending !== null && (
        <ReplaceAsk
          onReplace={() => setForm({ ...form, text: pending, pending: null })}
          onKeep={() => setForm({ ...form, pending: null })}
        />
      )}
      <Field
        label={t('referenceTitle')}
        value={title}
        max={draftLimits.referenceTitle}
        invalid={blank.title}
        disabled={off}
        onChange={(v) => setForm({ ...form, title: v })}
      />
      <TextBox value={text} invalid={blank.text} disabled={off} onChange={(v) => setForm({ ...form, text: v })} />
      {alert}
      <FormActions busy={busy} disabled={off || file.reading || long || !dirty} dirty={dirty} onCancel={onCancel} />
    </form>
  )
}

function FormActions({
  busy,
  disabled,
  dirty,
  onCancel,
}: {
  busy: boolean
  disabled: boolean
  dirty: boolean
  onCancel: () => void
}) {
  const t = useTranslations('draft')
  return (
    <div className="flex flex-col gap-1">
      <PrimaryAction submit disabled={disabled}>
        {busy ? t('saving') : t('save')}
      </PrimaryAction>
      <QuietAction onClick={onCancel}>{dirty ? t('discard') : t('close')}</QuietAction>
    </div>
  )
}

function ReplaceAsk({ onReplace, onKeep }: { onReplace: () => void; onKeep: () => void }) {
  const t = useTranslations('draft')
  return (
    <StateNotice tone="warning">
      {t('referenceReplaceAsk')}
      <div className="-ml-2 flex flex-wrap">
        <MiniButton label={t('referenceReplace')} onClick={onReplace}>
          {t('referenceReplace')}
        </MiniButton>
        <MiniButton label={t('referenceKeep')} onClick={onKeep}>
          {t('referenceKeep')}
        </MiniButton>
      </div>
    </StateNotice>
  )
}

// No `maxLength`: a browser would cut a long paste without a word.
function TextBox({
  value,
  invalid,
  disabled,
  onChange,
}: {
  value: string
  invalid: boolean
  disabled: boolean
  onChange: (value: string) => void
}) {
  const t = useTranslations('draft')
  const id = useId()
  const max = draftLimits.referenceChars
  const long = value.trim().length > max
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {t('referenceText')}
      </label>
      <textarea
        id={id}
        rows={6}
        value={value}
        readOnly={disabled}
        aria-invalid={invalid || long || undefined}
        aria-describedby={`${id}-privacy`}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border-2 bg-surface px-3 py-2 text-base read-only:bg-page ${invalid || long ? 'border-error-ink' : 'border-line'}`}
      />
      {value.length >= max * 0.8 && (
        <p className={`text-sm ${long ? 'font-bold text-error-ink' : 'text-muted'}`}>
          {t('count', { n: value.length, max })}
        </p>
      )}
      {long && <p className="text-sm font-bold text-error-ink">{t('referenceTooLong')}</p>}
      <p id={`${id}-privacy`} className="text-sm text-muted">
        {t('referencePrivacy')}
      </p>
    </div>
  )
}

function FilePicker({
  disabled,
  reading,
  error,
  onChoose,
}: {
  disabled: boolean
  reading: boolean
  error: ErrorCode | null
  onChoose: (input: HTMLInputElement) => void
}) {
  const t = useTranslations('draft')
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col items-start gap-1 rounded-lg bg-tile p-3">
      <input
        ref={input}
        type="file"
        accept=".pdf,.docx,.md,.markdown,.txt"
        aria-label={t('referenceFile')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => onChoose(e.target)}
      />
      <div className="-ml-2">
        <MiniButton label={t('referenceFile')} disabled={disabled || reading} onClick={() => input.current?.click()}>
          {t('referenceFile')}
        </MiniButton>
      </div>
      <p className="text-sm text-muted">{t('referenceFileHint')}</p>
      {reading && (
        <p role="status" className="text-sm font-bold">
          {t('referenceReading')}
        </p>
      )}
      {error && (
        <StateNotice tone="error" alert>
          {t(FILE_ERRORS[error] ?? 'referenceFileFailed')}
        </StateNotice>
      )}
    </div>
  )
}
