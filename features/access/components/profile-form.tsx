'use client'

import { useTranslations } from 'next-intl'
import { OndaAttribution } from '@/features/access/components/onda-attribution'
import { AvatarPicker } from '@/features/access/components/avatar-picker'
import type { AvatarId } from '@/features/shared/avatars'
import { Avatar } from '@/features/shared/components/avatar'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type ProfileStatus = 'idle' | 'saving' | 'saved' | 'error'

// Names and an avatar only: a member has no status or admin field here (E08-REQ-16.4).
export function ProfileForm({
  status,
  displayName,
  nickname,
  avatar,
  avatarError = false,
  languageHref = '/language?next=profile',
  privacyHref = '/privacy',
  pairHref = '/pair',
  onSubmit,
  onPickAvatar,
  onSignOut,
  children,
}: {
  status: ProfileStatus
  displayName: string
  nickname: string | null
  avatar: string | null
  avatarError?: boolean
  languageHref?: string
  privacyHref?: string
  pairHref?: string
  onPickAvatar?: (id: AvatarId) => void
  onSubmit?: (form: FormData) => void
  onSignOut?: () => void
  // A section that sits under the fields, such as what Mây remembers.
  children?: React.ReactNode
}) {
  const t = useTranslations('profile')
  const tp = useTranslations('privacy')
  const ta = useTranslations('pair')
  return (
    // react-doctor-disable-next-line react-doctor/no-prevent-default -- the form needs its client handler for the pending and error states
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.(new FormData(e.currentTarget))
      }}
    >
      <ScreenHeading title={t('title')} />
      <div className="flex flex-col gap-4">
        {status === 'error' && (
          <StateNotice tone="error" alert>
            {t('error')}
          </StateNotice>
        )}
        {/* The notices sit beside the avatar, in a row the avatar already makes tall enough, so they push nothing. */}
        <div className="flex items-center gap-3">
          <Avatar avatar={avatar} displayName={displayName} size={72} />
          <div className="flex-1">
            {status === 'saved' && <StateNotice tone="success">{t('saved')}</StateNotice>}
            {avatarError && (
              <StateNotice tone="error" alert>
                {t('avatarError')}
              </StateNotice>
            )}
          </div>
        </div>
        <AvatarPicker value={avatar} onPick={onPickAvatar} />
        <TextField
          label={t('displayName')}
          name="displayName"
          autoComplete="name"
          defaultValue={displayName}
          disabled={status === 'saving'}
          invalid={status === 'error'}
        />
        <TextField label={t('nickname')} name="nickname" defaultValue={nickname ?? ''} disabled={status === 'saving'} />
      </div>
      {children}
      <Footer>
        <PrimaryAction submit disabled={status === 'saving'}>
          {status === 'saving' ? t('saving') : t('save')}
        </PrimaryAction>
        <QuietAction href={languageHref}>{t('language')}</QuietAction>
        <QuietAction href={pairHref}>{ta('title')}</QuietAction>
        <QuietAction href={privacyHref}>{tp('title')}</QuietAction>
        <QuietAction onClick={onSignOut}>{t('signOut')}</QuietAction>
        <OndaAttribution />
      </Footer>
    </form>
  )
}
