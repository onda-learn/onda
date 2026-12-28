'use client'

import { useId, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { RULE_KEYS } from '@/features/lessons/rule-keys'
import type { ShareOutcome } from '@/features/lessons/services/lesson-sharing'
import type { MyLesson } from '@/features/lessons/services/member-lessons'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Dialog, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import type { PublicationRule } from '@/server/lessons/validate-lesson-for-publication'
import type { Result } from '@/server/result'

export type MyLessonsActions = {
  remove: (id: string) => Promise<Result<null>>
  share: (id: string) => Promise<Result<ShareOutcome>>
  copy: (id: string) => Promise<Result<{ id: string }>>
  removeShared: (id: string) => Promise<Result<null>>
  update: (id: string) => Promise<Result<{ id: string }>>
}

type Dialogue = { kind: 'delete' | 'share' | 'remove'; id: string } | { kind: 'unmet'; rules: PublicationRule[] }

// The title and the body of each confirmation.
const CONFIRM = {
  delete: ['confirmTitle', 'confirmBody'],
  share: ['shareTitle', 'shareBody'],
  remove: ['removeTitle', 'removeBody'],
} as const

// An update of a lesson has its own words: it replaces the lesson's content, and deleting it leaves the lesson.
const CONFIRM_UPDATE = {
  delete: ['updateDeleteTitle', 'updateDeleteBody', 'delete'],
  share: ['updateTitle', 'updateBody', 'apply'],
} as const

const UPDATE_STATE = { draft: 'updateDraft', waiting: 'updateWaiting', declined: 'updateDeclined' } as const

const noopSubscribe = () => () => {}
const canSendLink = () => typeof navigator.share === 'function'
const lessonLink = (id: string) => `${window.location.origin}/lessons/${id}`

// The profile section where a member finds the lessons they wrote. A draft is shared or deleted after one confirmation;
// a shared lesson is linked, updated, copied into a new draft or removed;
// an update is applied or deleted; a failed action leaves the row and one notice.
export function MyLessons({
  initial,
  actions,
  failed = false,
  confirming = null,
  unmet = null,
  share,
  linkOf = lessonLink,
  openHref,
}: {
  initial: MyLesson[]
  actions: MyLessonsActions
  failed?: boolean
  // The confirmation that shows first, and the rules a share still breaks. For a mock.
  confirming?: { kind: 'delete' | 'share' | 'remove'; id: string } | null
  unmet?: PublicationRule[] | null
  // "Share what you know". Absent when no model is configured.
  share?: React.ReactNode
  linkOf?: (id: string) => string
  // Where a draft opens, with `{id}` for the lesson: its conversation with Mây. Absent when no model is configured.
  openHref?: string
}) {
  const t = useTranslations('myLessons')
  const redirectOnLoss = useAccessRedirect()
  const router = useRouter()
  const ids = useId()
  const [lessons, setLessons] = useState(initial)
  const [error, setError] = useState(failed)
  const [notice, setNotice] = useState<
    'sharedNotice' | 'publishedNotice' | 'updatedNotice' | 'submittedNotice' | 'linkCopied' | 'copiedNotice' | null
  >(null)
  const [dialog, setDialog] = useState<Dialogue | null>(unmet ? { kind: 'unmet', rules: unmet } : confirming)
  const heading = useRef<HTMLHeadingElement>(null)
  const canSend = useSyncExternalStore(noopSubscribe, canSendLink, () => false)

  function begin() {
    setDialog(null)
    setError(false)
    setNotice(null)
  }

  // The row goes at once and comes back if the call fails. A lesson already gone is gone.
  async function drop(id: string, remove: (id: string) => Promise<Result<null>>) {
    const before = lessons
    begin()
    setLessons(lessons.filter((l) => l.id !== id && l.updates !== id))
    const result = await remove(id)
    if (result.success || result.error === 'not_found') return heading.current?.focus()
    setLessons(before)
    if (!redirectOnLoss(result.error)) setError(true)
  }

  async function shareDraft(id: string) {
    begin()
    const result = await actions.share(id)
    if (!result.success) return void (redirectOnLoss(result.error) || setError(true))
    if (result.data.outcome === 'unmet') return setDialog({ kind: 'unmet', rules: result.data.rules })
    const { outcome } = result.data
    if (outcome === 'updated') {
      // The update's row goes; its content is now the lesson's, and an earlier decline of the lesson is cleared.
      const applied = lessons.find((l) => l.id === id)!
      setLessons(
        lessons
          .filter((l) => l.id !== id)
          .map((l) =>
            l.id === applied.updates
              ? {
                  ...l,
                  title: applied.title,
                  edition: l.edition + 1,
                  state: l.state === 'declined' ? 'waiting' : l.state,
                  note: undefined,
                }
              : l,
          ),
      )
      return setNotice('updatedNotice')
    }
    const state = outcome === 'published' ? 'published' : 'waiting'
    setLessons(lessons.map((l) => (l.id === id ? { ...l, state, note: undefined } : l)))
    setNotice(
      outcome === 'submitted' ? 'submittedNotice' : outcome === 'published' ? 'publishedNotice' : 'sharedNotice',
    )
  }

  const open = (id: string) => router.push(openHref!.replace('{id}', id))

  async function update(id: string) {
    begin()
    const result = await actions.update(id)
    if (!result.success) return void (redirectOnLoss(result.error) || setError(true))
    open(result.data.id)
  }

  async function copy(id: string) {
    begin()
    const result = await actions.copy(id)
    if (!result.success) return void (redirectOnLoss(result.error) || setError(true))
    // With a model, the author lands in the new draft; without one, the row and a notice say it was made.
    if (openHref) return open(result.data.id)
    const source = lessons.find((l) => l.id === id)
    setLessons([{ id: result.data.id, title: source?.title ?? '', state: 'draft', edition: 1 }, ...lessons])
    setNotice('copiedNotice')
  }

  async function copyLink(id: string) {
    begin()
    try {
      await navigator.clipboard.writeText(linkOf(id))
      setNotice('linkCopied')
    } catch {
      setError(true)
    }
  }

  async function sendLink(id: string, title: string) {
    begin()
    try {
      await navigator.share({ url: linkOf(id), title })
    } catch (e) {
      // Closing the sheet is not a failure.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(true)
    }
  }

  const ask = (kind: 'delete' | 'share' | 'remove', id: string) => setDialog({ kind, id })

  function stateLine(l: MyLesson) {
    if (l.updates) {
      const state = l.state as keyof typeof UPDATE_STATE
      return t(UPDATE_STATE[state], { note: l.note ?? '' })
    }
    const state = l.state === 'declined' && l.note ? t('declinedNote', { note: l.note }) : t(l.state)
    return l.edition > 1 ? `${state} · ${t('edition', { edition: l.edition })}` : state
  }

  const confirmation = dialog && dialog.kind !== 'unmet' ? dialog : null
  const [title, body, confirm] =
    confirmation && confirmation.kind !== 'remove' && lessons.find((l) => l.id === confirmation.id)?.updates
      ? CONFIRM_UPDATE[confirmation.kind]
      : confirmation
        ? [...CONFIRM[confirmation.kind], confirmation.kind]
        : []

  return (
    <section aria-labelledby={`${ids}-title`} className="mt-8">
      <h2 ref={heading} id={`${ids}-title`} tabIndex={-1} className="text-lg font-bold outline-none">
        {t('title')}
      </h2>
      {share && <div className="mt-1">{share}</div>}
      {error && (
        <div className="mt-3">
          <StateNotice tone="error" alert>
            {t('error')}
          </StateNotice>
        </div>
      )}
      {notice && (
        <div className="mt-3">
          <StateNotice tone="success">{t(notice)}</StateNotice>
        </div>
      )}
      {lessons.length === 0 ? (
        <p className="mt-3 text-base">{t('empty')}</p>
      ) : (
        <ul className="mt-2">
          {lessons.map((l) => {
            const name = `${ids}-${l.id}`
            // An update is not a lesson of its own: it has no link, and its author may go on editing it in every state.
            const hasLink = !l.updates && l.state !== 'draft'
            return (
              <li key={l.id} className="border-t border-line py-3">
                <p id={name} className={`text-base break-words ${l.title ? 'font-bold' : 'text-muted'}`}>
                  {(l.state === 'draft' || l.updates) && openHref ? (
                    <a href={openHref.replace('{id}', l.id)} className="underline decoration-line underline-offset-4">
                      {l.title || t('untitled')}
                    </a>
                  ) : (
                    l.title || t('untitled')
                  )}
                </p>
                <p className="text-sm text-muted break-words">{stateLine(l)}</p>
                <div className="mt-1 flex flex-wrap gap-x-1">
                  {(l.state === 'draft' || l.updates) && (
                    <>
                      {!(l.updates && l.state === 'waiting') && (
                        <QuietAction onClick={() => ask('share', l.id)} describedBy={name}>
                          {t(l.updates ? 'apply' : 'share')}
                        </QuietAction>
                      )}
                      <QuietAction onClick={() => ask('delete', l.id)} describedBy={name}>
                        {t('delete')}
                      </QuietAction>
                    </>
                  )}
                  {hasLink && (
                    <>
                      <QuietAction onClick={() => void copyLink(l.id)} describedBy={name}>
                        {t('copyLink')}
                      </QuietAction>
                      {canSend && (
                        <QuietAction onClick={() => void sendLink(l.id, l.title)} describedBy={name}>
                          {t('sendLink')}
                        </QuietAction>
                      )}
                      {openHref && (
                        <QuietAction onClick={() => void update(l.id)} describedBy={name}>
                          {t('update')}
                        </QuietAction>
                      )}
                      <QuietAction onClick={() => void copy(l.id)} describedBy={name}>
                        {t('copyDraft')}
                      </QuietAction>
                    </>
                  )}
                  {hasLink && l.state !== 'published' && (
                    <QuietAction onClick={() => ask('remove', l.id)} describedBy={name}>
                      {t('remove')}
                    </QuietAction>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="bg-surface p-5">
          {dialog?.kind === 'unmet' ? (
            <>
              <DialogTitle className="text-lg font-bold">{t('notYet')}</DialogTitle>
              <ul className="mt-2 list-disc pl-5 text-base">
                {dialog.rules.map((rule) => (
                  <li key={rule}>{t(RULE_KEYS[rule])}</li>
                ))}
              </ul>
              <div className="mt-4 flex flex-col gap-1">
                <PrimaryAction onClick={() => setDialog(null)}>{t('okay')}</PrimaryAction>
              </div>
            </>
          ) : (
            confirmation && (
              <>
                <DialogTitle className="text-lg font-bold">{t(title!)}</DialogTitle>
                <p className="mt-2 text-base">{t(body!)}</p>
                <div className="mt-4 flex flex-col gap-1">
                  <PrimaryAction
                    onClick={() => {
                      if (confirmation.kind === 'share') void shareDraft(confirmation.id)
                      else
                        void drop(
                          confirmation.id,
                          confirmation.kind === 'delete' ? actions.remove : actions.removeShared,
                        )
                    }}
                  >
                    {t(confirm!)}
                  </PrimaryAction>
                  <QuietAction onClick={() => setDialog(null)}>{t('cancel')}</QuietAction>
                </div>
              </>
            )
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
