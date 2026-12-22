'use client'

import { useTranslations } from 'next-intl'
import { PASSWORD_MIN } from '@/features/access/schemas'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type SetPasswordStatus = 'idle' | 'submitting' | 'name-error' | 'password-error' | 'unavailable' | 'expired-link'

// The display name comes first: the member enters it when they first set a password. A recovering member has one already.
// `nameOnly` is the code sign-in: there is no password, so the name is all that is asked.
export function SetPasswordForm({ status, recovery = false, nameOnly = false, onSubmit }: { status: SetPasswordStatus; recovery?: boolean; nameOnly?: boolean; onSubmit?: (form: FormData) => void }) {
  const t = useTranslations('setPassword')
  const tu = useTranslations('unavailable')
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
      <ScreenHeading title={t(nameOnly ? 'nameTitle' : 'title')} />
      <div className="flex flex-col gap-4">
        {status === 'unavailable' && (
          <StateNotice tone="warning" alert title={tu('title')}>
            {tu('body')}
          </StateNotice>
        )}
        {!recovery && (
          <TextField
            label={t('displayName')}
            name="displayName"
            autoComplete="name"
            disabled={busy}
            error={status === 'name-error' ? t('errorDisplayName') : undefined}
          />
        )}
        {!nameOnly && (
          <TextField
            label={t('password')}
            name="password"
            type="password"
            autoComplete="new-password"
            hint={t('passwordHint')}
            disabled={busy}
            error={status === 'password-error' ? t('error', { min: PASSWORD_MIN }) : undefined}
          />
        )}
      </div>
      <Footer>
        <PrimaryAction submit disabled={busy}>
          {busy ? t('submitting') : t('submit')}
        </PrimaryAction>
      </Footer>
    </form>
  )
}
