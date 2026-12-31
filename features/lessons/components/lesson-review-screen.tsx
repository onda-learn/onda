'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import type { LessonView } from '@/features/learning/services/lesson-reads'
import { ActivityLabel } from '@/features/learning/components/activity-label'
import { SlideCard } from '@/features/learning/components/slide-card'
import { LessonAuthorNote } from '@/features/lessons/components/lesson-author-note'
import { DraftExtras } from '@/features/lessons/components/draft-extras'
import type { DraftFlashcard, DraftNote, DraftReference } from '@/features/lessons/services/lesson-extras'
import type { ReviewKey } from '@/features/lessons/services/lesson-review'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Dialog, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import { Label } from '@/features/shared/components/ui/label'
import type { Result } from '@/server/result'

export type ReviewActions = {
  // `version` is the one the admin read.
  approve: (id: string, version: number) => Promise<Result<null>>
  decline: (id: string, version: number, note: string) => Promise<Result<null>>
  remove: (id: string) => Promise<Result<null>>
}

const MAX_NOTE = 500

function ReviewNotices(props: { isUpdate: boolean; changed: boolean; failed: boolean; gone: boolean }) {
  const t = useTranslations('lessonReview')
  return (
    <div className="mt-3 flex flex-col gap-3">
      {props.isUpdate && <StateNotice>{t('updateNote')}</StateNotice>}
      {props.changed && (
        <StateNotice tone="warning" alert>
          {t('changed')}
        </StateNotice>
      )}
      {props.failed && (
        <StateNotice tone="error" alert>
          {t('error')}
        </StateNotice>
      )}
      {props.gone && <StateNotice tone="warning">{t('gone')}</StateNotice>}
    </div>
  )
}

// Read-only, and apart from the private notes: learners get this through Mây.
function ReviewReferences({ references }: { references: DraftReference[] }) {
  const t = useTranslations('lessonReview')
  const draft = useTranslations('draft')
  if (references.length === 0) return null
  return (
    <section aria-labelledby="review-references" className="flex flex-col gap-3">
      <div>
        <h2 id="review-references" className="text-lg font-bold">
          {draft('references')}
        </h2>
        <p className="text-sm text-muted">{t('referencesHint')}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {references.map((r) => (
          <li key={r.id} className="rounded-lg border border-line">
            <details>
              <summary className="min-h-11 cursor-pointer rounded-lg px-4 py-2.5 text-base font-bold break-words">
                {r.title}
              </summary>
              <p className="px-4 pb-4 text-base break-words whitespace-pre-wrap">{r.text}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}

// A waiting lesson as a learner reads it, with the correct choice and every explanation of each question, and the
// admin's three answers: approve, decline with a note, remove after one confirmation. An update of a published lesson
// is approved or declined: removing is for lessons.
export function LessonReviewScreen({
  lesson,
  keys,
  flashcards,
  notes,
  references = [],
  waiting,
  version,
  isUpdate = false,
  imageUrls = {},
  actions,
  learnerHref,
  backHref = '/profile',
  deciding = null,
  failed = false,
  lostRight = false,
  changed = false,
}: {
  lesson: LessonView
  keys: Record<string, ReviewKey>
  flashcards?: DraftFlashcard[]
  notes?: DraftNote[]
  references?: DraftReference[]
  waiting: boolean
  version: number
  isUpdate?: boolean
  imageUrls?: Record<string, string>
  actions: ReviewActions
  learnerHref: string
  backHref?: string
  // The step that shows first. For a mock.
  deciding?: 'decline' | 'remove' | null
  failed?: boolean
  lostRight?: boolean
  changed?: boolean
}) {
  const t = useTranslations('lessonReview')
  const draft = useTranslations('draft')
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const ids = useId()
  const [step, setStep] = useState(deciding)
  const [note, setNote] = useState('')
  const [error, setError] = useState(failed)
  const [gone, setGone] = useState(false)
  const [revoked, setRevoked] = useState(lostRight)
  const [busy, setBusy] = useState(false)
  const [stale, setStale] = useState(changed)

  async function answer(run: () => Promise<Result<null>>) {
    setBusy(true)
    setError(false)
    setStale(false)
    const result = await run().finally(() => setBusy(false))
    if (result.success) return router.push(backHref)
    // The admin right is gone, not the session.
    if (result.error === 'not_admin') {
      setStep(null)
      return setRevoked(true)
    }
    if (redirectOnLoss(result.error)) return
    // A lesson another admin answered first, or one that is gone, is not a failure to retry.
    if (result.error === 'not_found') return setGone(true)
    // The author changed it while the admin read: show the current content, and let the admin answer that.
    if (result.error === 'conflict') {
      setStale(true)
      return router.refresh()
    }
    setError(true)
    setStep(null)
  }

  const trimmed = note.trim()
  return (
    <>
      <ScreenHeading title={lesson.title} intro={lesson.goal || undefined} />
      {/* The lesson an update replaces is already reviewed. */}
      <LessonAuthorNote author={lesson.author} notReviewed={waiting && !isUpdate} />
      <ReviewNotices isUpdate={isUpdate} changed={stale} failed={error} gone={gone} />

      <ol className="mt-4 flex flex-col gap-6">
        {lesson.activities.map((a) => (
          <li key={a.id} className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-bold">{t(a.kind)}</h2>
              <ActivityLabel as="h3" title={a.title} description={a.description} className="mt-1" />
              {a.isOptional && <p className="mt-1 text-sm text-muted">{draft('optional')}</p>}
              {a.kind === 'quiz' && a.questions.length > 1 && (
                <p className="mt-1 text-base text-muted">
                  {draft('questionsAsked', {
                    shown: Math.min(a.questionsShown, a.questions.length),
                    total: a.questions.length,
                  })}
                </p>
              )}
            </div>
            {a.kind === 'video' && (
              <p className="text-base break-all">{a.video?.source === 'link' ? a.video.url : t('uploadedVideo')}</p>
            )}
            {a.kind === 'slides' &&
              a.slides.map((s) => (
                <div key={s.id} className="rounded-lg bg-tile p-4">
                  <SlideCard slide={s} imageUrl={imageUrls[s.id]} />
                </div>
              ))}
            {a.kind === 'quiz' &&
              a.questions.map((q) => {
                const key = keys[q.id]
                return (
                  <div key={q.id} className="flex flex-col gap-2">
                    <p className="text-base font-bold break-words">{q.prompt}</p>
                    <ul className="flex flex-col gap-2">
                      {q.choices.map((c) => {
                        const right = key?.correctChoiceId === c.id
                        return (
                          <li
                            key={c.id}
                            className={`rounded-lg px-3 py-2 text-base ${right ? 'bg-success text-success-ink' : 'bg-tile'}`}
                            data-correct={right}
                          >
                            <p className="break-words">
                              {c.text}
                              {right && <span className="ml-2 text-sm font-bold">{t('correct')}</span>}
                            </p>
                            {key?.explanations[c.id] && (
                              <p className="mt-1 text-sm break-words">{key.explanations[c.id]}</p>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-col gap-6 empty:hidden">
        <ReviewReferences references={references} />
        <DraftExtras flashcards={flashcards ?? []} notes={notes ?? []} notesHint={t('notesPrivate')} heading="h2" />
      </div>

      {revoked ? (
        <Footer>
          <StateNotice tone="warning" alert>
            {t('revoked')}
          </StateNotice>
        </Footer>
      ) : (
        <Footer>
          {waiting && step !== 'decline' && (
            <PrimaryAction disabled={busy} onClick={() => void answer(() => actions.approve(lesson.id, version))}>
              {t('approve')}
            </PrimaryAction>
          )}
          {step === 'decline' ? (
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                if (trimmed) void answer(() => actions.decline(lesson.id, version, trimmed))
              }}
            >
              <Label htmlFor={`${ids}-note`}>{t('noteLabel')}</Label>
              <textarea
                id={`${ids}-note`}
                rows={4}
                value={note}
                maxLength={MAX_NOTE}
                aria-describedby={`${ids}-hint`}
                autoFocus
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-2xl border-2 border-line bg-surface px-3.5 py-2.5 text-base"
              />
              <p id={`${ids}-hint`} className="text-sm text-muted">
                {t('noteHint')}
              </p>
              <PrimaryAction submit disabled={busy || !trimmed}>
                {t('decline')}
              </PrimaryAction>
              <QuietAction onClick={() => setStep(null)}>{t('cancel')}</QuietAction>
            </form>
          ) : (
            waiting && <QuietAction onClick={() => setStep('decline')}>{t('decline')}</QuietAction>
          )}
          <QuietAction href={learnerHref}>{t('tryIt')}</QuietAction>
          {!isUpdate && <QuietAction onClick={() => setStep('remove')}>{t('remove')}</QuietAction>}
        </Footer>
      )}

      <Dialog open={step === 'remove'} onOpenChange={(open) => !open && setStep(null)}>
        <DialogContent className="bg-surface p-5">
          <DialogTitle className="text-lg font-bold">{t('removeTitle')}</DialogTitle>
          <p className="mt-2 text-base">{t('removeBody')}</p>
          <div className="mt-4 flex flex-col gap-1">
            <PrimaryAction disabled={busy} onClick={() => void answer(() => actions.remove(lesson.id))}>
              {t('remove')}
            </PrimaryAction>
            <QuietAction onClick={() => setStep(null)}>{t('cancel')}</QuietAction>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
