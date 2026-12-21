'use client'

import { useTranslations } from 'next-intl'
import { PASSWORD_MIN } from '@/features/access/schemas'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type SetPasswordStatus = 'idle' | 'submitting' | 'name-error' | 'password-error' | 'expired-link'

// The display name comes first: the member enters it when they first set a password. A recovering member has one already.
export function SetPasswordForm({ status, recovery = false, onSubmit }: { status: SetPasswordStatus; recovery?: boolean; onSubmit?: (form: FormData) => void }) {
  const t = useTranslations('setPassword')
  if (status === 'expired-link') {
    return (
      <>
        <ScreenHeading title={t('expiredTitle')} />
        <StateNotice tone="warning" alert>{t('expiredBody')}</StateNotice>
      </>
    )
  }
  const busy = status === 'submitting'
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.(new FormData(e.currentTarget))
      }}
    >
      <ScreenHeading title={t('title')} intro={t(recovery ? 'introRecovery' : 'intro')} />
      <div className="flex flex-col gap-4">
        {status === 'name-error' && <StateNotice tone="error" alert>{t('errorDisplayName')}</StateNotice>}
        {status === 'password-error' && <StateNotice tone="error" alert>{t('error', { min: PASSWORD_MIN })}</StateNotice>}
        {!recovery && <TextField label={t('displayName')} name="displayName" autoComplete="name" disabled={busy} invalid={status === 'name-error'} />}
        <TextField
          label={t('password')}
          name="password"
          type="password"
          autoComplete="new-password"
          hint={t('passwordHint')}
          disabled={busy}
          invalid={status === 'password-error'}
        />
      </div>
      <Footer>
        <PrimaryAction submit disabled={busy}>
          {busy ? t('submitting') : t('submit')}
        </PrimaryAction>
      </Footer>
    </form>
  )
}
