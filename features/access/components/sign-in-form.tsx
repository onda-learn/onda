'use client'

import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type SignInStatus = 'idle' | 'submitting' | 'error' | 'unavailable'

export function SignInForm({ status, onSubmit }: { status: SignInStatus; onSubmit?: (form: FormData) => void }) {
  const t = useTranslations('signIn')
  const tu = useTranslations('unavailable')
  const busy = status === 'submitting'
  return (
    <>
      {status === 'unavailable' && (
        <StateNotice tone="warning" alert title={tu('title')}>
          {tu('body')}
        </StateNotice>
      )}
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(new FormData(e.currentTarget))
        }}
      >
        <Mascot size={88} />
        <ScreenHeading title={t('title')} intro={t('intro')} />
        <div className="flex flex-col gap-4">
          {status === 'error' && <StateNotice tone="error" alert>{t('error')}</StateNotice>}
          <TextField label={t('email')} name="email" type="email" autoComplete="email" disabled={busy} invalid={status === 'error'} />
          <TextField label={t('password')} name="password" type="password" autoComplete="current-password" disabled={busy} invalid={status === 'error'} />
          <p className="text-support text-muted">{t('help')}</p>
        </div>
        <Footer>
          <PrimaryAction submit disabled={busy}>
            {busy ? t('submitting') : t('submit')}
          </PrimaryAction>
        </Footer>
      </form>
    </>
  )
}
