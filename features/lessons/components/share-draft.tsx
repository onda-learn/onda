'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { RULE_KEYS } from '@/features/lessons/rule-keys'
import type { ShareOutcome } from '@/features/lessons/services/lesson-sharing'
import { PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Button } from '@/features/shared/components/ui/button'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Dialog, DialogContent, DialogTitle } from '@/features/shared/components/ui/dialog'
import type { PublicationRule } from '@/server/lessons/validate-lesson-for-publication'
import type { Result } from '@/server/result'

// `hint`: the line that sends the author to the list of what is missing, shown only when the panel shows that list.
// Share from the draft screen: the same confirmation and the same list of unmet rules as in My lessons. A shared
// lesson leaves the draft screen, so the member goes on to My lessons, where its link is.
export function ShareDraft({
  lessonId,
  share,
  unmet,
  hint = true,
  update = false,
  doneHref = '/profile',
}: {
  lessonId: string
  share: (id: string) => Promise<Result<ShareOutcome>>
  unmet: PublicationRule[]
  hint?: boolean
  // The draft updates a shared or published lesson.
  update?: boolean
  doneHref?: string
}) {
  const t = useTranslations('myLessons')
  const d = useTranslations('draft')
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [dialog, setDialog] = useState<'confirm' | PublicationRule[] | null>(null)
  const [error, setError] = useState(false)

  const label = t(update ? 'apply' : 'share')

  async function go() {
    setDialog(null)
    setError(false)
    const result = await share(lessonId)
    if (!result.success) return void (redirectOnLoss(result.error) || setError(true))
    if (result.data.outcome === 'unmet') return setDialog(result.data.rules)
    router.push(doneHref)
  }

  return (
    <div className="flex items-center justify-end gap-3">
      {error && (
        <StateNotice tone="error" alert>
          {t('error')}
        </StateNotice>
      )}
      {/* The list of what is missing sits in the draft panel. The server still checks the rules when the author shares. */}
      {hint && unmet.length > 0 && (
        <span id="share-wait" className="text-sm text-muted">
          {d('shareWait')}
        </span>
      )}
      <Button
        type="button"
        variant="quiet"
        size="compact"
        disabled={unmet.length > 0}
        aria-describedby={hint && unmet.length > 0 ? 'share-wait' : undefined}
        onClick={() => setDialog('confirm')}
      >
        {label}
      </Button>
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="bg-surface p-5">
          {dialog === 'confirm' ? (
            <>
              <DialogTitle className="text-lg font-bold">{t(update ? 'updateTitle' : 'shareTitle')}</DialogTitle>
              <p className="mt-2 text-base">{t(update ? 'updateBody' : 'shareBody')}</p>
              <div className="mt-4 flex flex-col gap-1">
                <PrimaryAction onClick={() => void go()}>{label}</PrimaryAction>
                <QuietAction onClick={() => setDialog(null)}>{t('cancel')}</QuietAction>
              </div>
            </>
          ) : (
            dialog && (
              <>
                <DialogTitle className="text-lg font-bold">{t('notYet')}</DialogTitle>
                <ul className="mt-2 list-disc pl-5 text-base">
                  {dialog.map((rule) => (
                    <li key={rule}>{t(RULE_KEYS[rule])}</li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-col gap-1">
                  <PrimaryAction onClick={() => setDialog(null)}>{t('okay')}</PrimaryAction>
                </div>
              </>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
