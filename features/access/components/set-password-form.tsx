'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { AvatarPicker } from '@/features/access/components/avatar-picker'
import { PASSWORD_MIN } from '@/features/access/schemas'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type SetPasswordStatus =
  | 'idle'
  | 'submitting'
  | 'name-error'
  | 'nickname-error'
  | 'password-error'
  | 'same-password'
  | 'unavailable'
  | 'expired-link'

// The display name comes first: the member enters it when they first set a password. A recovering member has one already.
// `nameOnly` is the code sign-in: there is no password to ask. The nickname and the avatar are optional, and none is picked for the member.
export function SetPasswordForm({
  status,
  recovery = false,
  nameOnly = false,
  onSubmit,
}: {
  status: SetPasswordStatus
  recovery?: boolean
  nameOnly?: boolean
  onSubmit?: (form: FormData) => void
}) {
  const t = useTranslations('setPassword')
  const tp = useTranslations('profile')
  const tu = useTranslations('unavailable')
  const [avatar, setAvatar] = useState<string | null>(null)
  if (status === 'expired-link') {
    return (
      <>
        <ScreenHeading title={t('expiredTitle')} />
        <StateNotice tone="warning" alert>
          {t('expiredBody')}
        </StateNotice>
      </>
    )
  }
  const busy = status === 'submitting'
  return (
    // react-doctor-disable-next-line react-doctor/no-prevent-default -- the form needs its client handler for the pending and error states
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
            autoFocus
            disabled={busy}
            error={status === 'name-error' ? t('errorDisplayName') : undefined}
          />
        )}
        {!recovery && (
          <TextField
            label={tp('nickname')}
            name="nickname"
            disabled={busy}
            error={status === 'nickname-error' ? t('errorNickname') : undefined}
          />
        )}
        {!recovery && <AvatarPicker value={avatar} onPick={setAvatar} />}
        {!nameOnly && (
          <TextField
            label={t('password')}
            name="password"
            type="password"
            autoComplete="new-password"
            autoFocus={recovery}
            hint={t('passwordHint')}
            disabled={busy}
            error={
              status === 'password-error'
                ? t('error', { min: PASSWORD_MIN })
                : status === 'same-password'
                  ? t('errorSamePassword')
                  : undefined
            }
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
