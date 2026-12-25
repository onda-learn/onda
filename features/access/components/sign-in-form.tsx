'use client'

import { useLocale, useTranslations } from 'next-intl'
import { LocaleToggle } from '@/features/access/components/locale-toggle'
import type { LocaleCode } from '@/features/access/components/language-switch'
import { OndaAttribution } from '@/features/access/components/onda-attribution'
import { CodeField } from '@/features/shared/components/code-field'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type SignInStatus = 'idle' | 'submitting' | 'error' | 'unavailable'

export function SignInForm({
  status,
  signUpHref,
  onSubmit,
  onLocaleChange,
}: {
  status: SignInStatus
  signUpHref?: string
  onSubmit?: (form: FormData) => void
  onLocaleChange?: (locale: LocaleCode) => void
}) {
  const locale = useLocale()
  const t = useTranslations('signIn')
  const tu = useTranslations('unavailable')
  const busy = status === 'submitting'
  const tn = useTranslations('signUp')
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
          {status === 'error' && (
            <StateNotice tone="error" alert>
              {t('error')}
            </StateNotice>
          )}
          <TextField
            label={t('email')}
            name="email"
            type="email"
            autoComplete="email"
            disabled={busy}
            invalid={status === 'error'}
          />
          <TextField
            label={t('password')}
            name="password"
            type="password"
            autoComplete="current-password"
            disabled={busy}
            invalid={status === 'error'}
          />
          <p className="text-sm text-muted">{t('help')}</p>
        </div>
        <Footer>
          <PrimaryAction submit disabled={busy}>
            {busy ? t('submitting') : t('submit')}
          </PrimaryAction>
          {signUpHref && <QuietAction href={signUpHref}>{tn('link')}</QuietAction>}
          <LocaleToggle current={locale} onChange={onLocaleChange} />
          <OndaAttribution />
        </Footer>
      </form>
    </>
  )
}

export type CodeStep = 'email' | 'code'

// Sign-in by a code: the email first, then the eight digits. The unavailable notice and one error serve both steps.
export function SignInCodeForm({
  step,
  email,
  status,
  fromSignUp,
  signUpHref,
  onSubmit,
  onResend,
  onChangeEmail,
  changeEmailHref,
  onLocaleChange,
}: {
  step: CodeStep
  email: string
  status: SignInStatus | 'resent'
  // Sign-up refuses outside addresses, so its intro need not hedge about accounts.
  fromSignUp?: boolean
  signUpHref?: string
  onSubmit?: (form: FormData) => void
  onResend?: () => void
  onChangeEmail?: () => void
  // Set when another screen asked for the email, such as sign-up.
  changeEmailHref?: string
  onLocaleChange?: (locale: LocaleCode) => void
}) {
  const locale = useLocale()
  const t = useTranslations('signIn')
  const tu = useTranslations('unavailable')
  const tn = useTranslations('signUp')
  const busy = status === 'submitting'
  const asking = step === 'email'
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
        <ScreenHeading
          title={asking ? t('title') : t('codeTitle')}
          intro={asking ? undefined : fromSignUp ? tn('codeIntro', { email }) : t('codeIntro', { email })}
        />
        <div className="flex flex-col gap-4">
          {status === 'error' && (
            <StateNotice tone="error" alert>
              {asking ? t('emailError') : t('codeError')}
            </StateNotice>
          )}
          {status === 'resent' && <StateNotice tone="success">{t('resent')}</StateNotice>}
          {asking ? (
            <>
              <TextField
                label={t('email')}
                name="email"
                type="email"
                autoComplete="email"
                defaultValue={email}
                disabled={busy}
                invalid={status === 'error'}
              />
              <p className="text-sm text-muted">{t('codeHelp')}</p>
            </>
          ) : (
            <CodeField label={t('code')} name="code" disabled={busy} invalid={status === 'error'} />
          )}
        </div>
        <Footer>
          <PrimaryAction submit disabled={busy}>
            {busy ? t(asking ? 'sending' : 'submitting') : t(asking ? 'sendCode' : 'codeSubmit')}
          </PrimaryAction>
          <CodeActions
            asking={asking}
            busy={busy}
            signUpHref={signUpHref}
            onResend={onResend}
            onChangeEmail={onChangeEmail}
            changeEmailHref={changeEmailHref}
          />
          <LocaleToggle current={locale} onChange={onLocaleChange} />
          <OndaAttribution />
        </Footer>
      </form>
    </>
  )
}

function CodeActions({
  asking,
  busy,
  signUpHref,
  onResend,
  onChangeEmail,
  changeEmailHref,
}: {
  asking: boolean
  busy: boolean
  signUpHref?: string
  onResend?: () => void
  onChangeEmail?: () => void
  changeEmailHref?: string
}) {
  const t = useTranslations('signIn')
  const tn = useTranslations('signUp')
  if (asking) return signUpHref ? <QuietAction href={signUpHref}>{tn('link')}</QuietAction> : null
  return (
    <>
      <QuietAction disabled={busy} onClick={onResend}>
        {t('resend')}
      </QuietAction>
      <QuietAction href={changeEmailHref} disabled={busy} onClick={onChangeEmail}>
        {t('otherEmail')}
      </QuietAction>
    </>
  )
}
