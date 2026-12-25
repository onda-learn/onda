'use client'

import { useTranslations } from 'next-intl'
import { OndaAttribution } from '@/features/access/components/onda-attribution'
import { CodeField } from '@/features/shared/components/code-field'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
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
  onSubmit,
  onResend,
  onChangeEmail,
}: {
  step: CodeStep
  email: string
  status: SignInStatus | 'resent'
  onSubmit?: (form: FormData) => void
  onResend?: () => void
  onChangeEmail?: () => void
}) {
  const t = useTranslations('signIn')
  const tu = useTranslations('unavailable')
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
          intro={asking ? undefined : t('codeIntro', { email })}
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
          {!asking && (
            <>
              <QuietAction disabled={busy} onClick={onResend}>
                {t('resend')}
              </QuietAction>
              <QuietAction disabled={busy} onClick={onChangeEmail}>
                {t('otherEmail')}
              </QuietAction>
            </>
          )}
          <OndaAttribution />
        </Footer>
      </form>
    </>
  )
}
