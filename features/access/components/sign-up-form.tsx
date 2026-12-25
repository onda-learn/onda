'use client'

import { useEffect, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { LocaleToggle } from '@/features/access/components/locale-toggle'
import type { LocaleCode } from '@/features/access/components/language-switch'
import { OndaAttribution } from '@/features/access/components/onda-attribution'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'
import type { SignInMethod } from '@/server/settings/sign-in-method'

export type SignUpStatus = 'idle' | 'submitting' | 'invalid' | 'refused' | 'unavailable' | 'sent'

// `sent` is for passwords. A code installation shows the code step instead.
export function SignUpForm({
  method,
  status,
  email,
  signInHref,
  changeEmailHref = '/sign-up',
  onSubmit,
  onLocaleChange,
}: {
  method: SignInMethod
  status: SignUpStatus
  email?: string
  signInHref: string
  changeEmailHref?: string
  onSubmit?: (form: FormData) => void
  onLocaleChange?: (locale: LocaleCode) => void
}) {
  const locale = useLocale()
  const t = useTranslations('signUp')
  const ts = useTranslations('signIn')
  const tu = useTranslations('unavailable')
  const busy = status === 'submitting'
  const code = method === 'otp'
  const rejected = status === 'invalid' || status === 'refused'

  if (status === 'sent') {
    return <SentNotice email={email ?? ''} {...{ signInHref, changeEmailHref, onLocaleChange }} />
  }

  return (
    <>
      {status === 'unavailable' && (
        <StateNotice tone="warning" alert title={tu('title')}>
          {tu('body')}
        </StateNotice>
      )}
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default -- the form needs its client handler for the pending and error states */}
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(new FormData(e.currentTarget))
        }}
      >
        <Mascot size={88} />
        <ScreenHeading title={t('title')} />
        <div className="flex flex-col gap-4">
          {rejected && (
            <StateNotice tone="error" alert>
              {status === 'refused' ? t('refused') : ts('emailError')}
            </StateNotice>
          )}
          <TextField
            label={t('email')}
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={email}
            disabled={busy}
            invalid={rejected}
          />
          <p className="text-sm text-muted">{code ? ts('codeHelp') : t('passwordHelp')}</p>
        </div>
        <Footer>
          <PrimaryAction submit disabled={busy}>
            {code ? (busy ? ts('sending') : ts('sendCode')) : busy ? t('submitting') : t('submit')}
          </PrimaryAction>
          <QuietAction href={signInHref}>{t('signIn')}</QuietAction>
          <LocaleToggle current={locale} onChange={onLocaleChange} />
          <OndaAttribution />
        </Footer>
      </form>
    </>
  )
}

function SentNotice({
  email,
  signInHref,
  changeEmailHref,
  onLocaleChange,
}: {
  email: string
  signInHref: string
  changeEmailHref: string
  onLocaleChange?: (locale: LocaleCode) => void
}) {
  const locale = useLocale()
  const t = useTranslations('signUp')
  const ts = useTranslations('signIn')
  const heading = useRef<HTMLHeadingElement>(null)
  // The pressed button is gone, so focus moves to what replaced the form.
  useEffect(() => heading.current?.focus(), [])
  return (
    <>
      <Mascot size={88} />
      <ScreenHeading ref={heading} title={t('sentTitle')} intro={t('sentBody', { email })} />
      <Footer>
        <QuietAction href={changeEmailHref}>{ts('otherEmail')}</QuietAction>
        <QuietAction href={signInHref}>{t('signIn')}</QuietAction>
        <LocaleToggle current={locale} onChange={onLocaleChange} />
        <OndaAttribution />
      </Footer>
    </>
  )
}
