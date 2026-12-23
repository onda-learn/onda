'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { QuietAction } from '@/features/shared/components/actions'
import { StateNotice } from '@/features/shared/components/state-notice'
import type { Result } from '@/server/result'

// "Share what you know" (E11-REQ-20): creates a draft and opens its conversation with Mây. The caller shows it only when a model
// is configured (E11-REQ-28). A second tap while the first is on its way does nothing.
export function ShareLesson({
  create,
  hrefOf = (id) => `/lessons/${id}/draft`,
  failed = false,
}: {
  create: () => Promise<Result<{ id: string }>>
  hrefOf?: (id: string) => string
  failed?: boolean
}) {
  const t = useTranslations('draft')
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const busy = useRef(false)
  const [error, setError] = useState(failed)

  async function start() {
    if (busy.current) return
    busy.current = true
    setError(false)
    try {
      const made = await create()
      if (made.success) return router.push(hrefOf(made.data.id))
      if (!redirectOnLoss(made.error)) setError(true)
    } catch {
      setError(true)
    }
    busy.current = false
  }

  return (
    <div>
      <QuietAction onClick={() => void start()}>{t('share')}</QuietAction>
      {error && (
        <StateNotice tone="error" alert>
          {t('shareFailed')}
        </StateNotice>
      )}
    </div>
  )
}
