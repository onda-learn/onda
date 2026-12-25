import { redirect } from 'next/navigation'
import { Unavailable } from '@/features/access/components/unavailable'
import { AccessLostView } from '@/features/access/components/access-lost-view'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import type { ErrorCode } from '@/server/result'

// What a lesson page shows when its read fails. A missing or deleted lesson shows the access-lost
// state and no lesson content (E01-REQ-19.1); an outage keeps the session (AD-10).
export function lessonFailure(error: ErrorCode) {
  if (error === 'forbidden') redirect('/access-lost')
  if (error === 'unauthenticated') redirect('/sign-in')
  if (error === 'unavailable') return <Unavailable />
  return (
    <ScreenShell>
      <AccessLostView lost="lesson" backHref="/lessons" />
    </ScreenShell>
  )
}
