'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { updateNamesAction } from '@/features/access/actions/member-mutation-actions'
import { signOutAction } from '@/features/access/actions/session-mutation-actions'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

type Status = 'idle' | 'saving' | 'saved' | 'error'

// Names only: a member has no status or admin field here (E08-REQ-16.4).
export function ProfileForm({ displayName, nickname }: { displayName: string; nickname: string | null }) {
  const t = useTranslations('profile')
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()
  const [status, setStatus] = useState<Status>('idle')

  async function save(form: FormData) {
    setStatus('saving')
    const result = await updateNamesAction(form)
    if (result.success) return setStatus('saved')
    if (!redirectOnLoss(result.error)) setStatus('error')
  }

  async function leave() {
    await signOutAction()
    router.replace('/sign-in')
  }

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        void save(new FormData(e.currentTarget))
      }}
    >
      <ScreenHeading title={t('title')} intro={t('intro')} />
      <div className="flex flex-col gap-4">
        {status === 'error' && <StateNotice tone="error" alert>{t('error')}</StateNotice>}
        {status === 'saved' && <StateNotice tone="success">{t('saved')}</StateNotice>}
        <TextField label={t('displayName')} name="displayName" autoComplete="name" defaultValue={displayName} disabled={status === 'saving'} invalid={status === 'error'} />
        <TextField label={t('nickname')} name="nickname" defaultValue={nickname ?? ''} disabled={status === 'saving'} />
      </div>
      <Footer>
        <PrimaryAction submit disabled={status === 'saving'}>
          {status === 'saving' ? t('saving') : t('save')}
        </PrimaryAction>
        <QuietAction href="/language">{t('language')}</QuietAction>
        <QuietAction onClick={() => void leave()}>{t('signOut')}</QuietAction>
      </Footer>
    </form>
  )
}
