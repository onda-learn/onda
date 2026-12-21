import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { currentMember } from '@/features/access/services/current-member'
import { ScreenShell } from '@/features/shared/components/screen-shell'
import { StateNotice } from '@/features/shared/components/state-notice'

type Member = Extract<Awaited<ReturnType<typeof currentMember>>, { success: true }>['data']

export function Unavailable() {
  const t = useTranslations('unavailable')
  return (
    <ScreenShell>
      <StateNotice tone="warning" alert title={t('title')}>
        {t('body')}
      </StateNotice>
    </ScreenShell>
  )
}

// Every protected page checks the member itself: a layout does not re-run on client navigation.
// A member with no display name goes to first run. An Auth outage keeps the session (AD-10).
export async function memberPage(render: (member: Member) => ReactNode | Promise<ReactNode>): Promise<ReactNode> {
  const result = await currentMember()
  if (result.success) {
    if (result.data.profile.display_name === null) redirect('/set-password')
    return await render(result.data)
  }
  if (result.error === 'unauthenticated') redirect('/sign-in')
  if (result.error === 'forbidden') redirect('/access-lost')
  return <Unavailable />
}
