'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'
import { StateNotice } from '@/features/shared/components/state-notice'
import { TextField } from '@/features/shared/components/text-field'

export type PairStatus =
  | 'enter'
  | 'checking'
  | 'refused'
  | 'unavailable'
  | 'notice'
  | 'confirming'
  | 'declining'
  | 'answer-unavailable'
  | 'connected'
  | 'declined'

function Outage() {
  const tu = useTranslations('unavailable')
  return (
    <StateNotice tone="warning" alert title={tu('title')}>
      {tu('body')}
    </StateNotice>
  )
}

export function PairView({
  status,
  name,
  backHref = '/profile',
  homeHref = '/',
  onCheck,
  onAnswer,
}: {
  status: PairStatus
  name: string
  backHref?: string
  homeHref?: string
  onCheck?: (code: string) => void
  onAnswer?: (answer: 'confirm' | 'decline') => void
}) {
  if (status === 'connected' || status === 'declined') return <Answered status={status} homeHref={homeHref} />
  if (status === 'notice' || status === 'confirming' || status === 'declining' || status === 'answer-unavailable') {
    return <Notice status={status} name={name} onAnswer={onAnswer} />
  }
  return <CodeForm status={status} backHref={backHref} onCheck={onCheck} />
}

function CodeForm({
  status,
  backHref,
  onCheck,
}: {
  status: PairStatus
  backHref: string
  onCheck?: (code: string) => void
}) {
  const t = useTranslations('pair')
  const busy = status === 'checking'
  return (
    // react-doctor-disable-next-line react-doctor/no-prevent-default -- the form needs its client handler for the pending and error states
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        onCheck?.(String(new FormData(e.currentTarget).get('code') ?? ''))
      }}
    >
      <ScreenHeading title={t('title')} intro={t('intro')} />
      <div className="flex flex-col gap-4">
        {status === 'unavailable' && <Outage />}
        {status === 'refused' && (
          <StateNotice tone="error" alert>
            {t('refused')}
          </StateNotice>
        )}
        <TextField
          label={t('code')}
          name="code"
          autoComplete="off"
          autoFocus
          disabled={busy}
          invalid={status === 'refused'}
        />
      </div>
      <Footer>
        <PrimaryAction submit disabled={busy}>
          {busy ? t('checking') : t('submit')}
        </PrimaryAction>
        <QuietAction href={backHref}>{t('back')}</QuietAction>
      </Footer>
    </form>
  )
}

// The pressed button is gone, so focus moves to what replaced it.
function useFocusedHeading() {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  return heading
}

function Notice({
  status,
  name,
  onAnswer,
}: {
  status: PairStatus
  name: string
  onAnswer?: (answer: 'confirm' | 'decline') => void
}) {
  const t = useTranslations('pair')
  const heading = useFocusedHeading()
  const busy = status === 'confirming' || status === 'declining'
  return (
    <>
      <ScreenHeading ref={heading} title={t('noticeTitle')} />
      <div className="flex flex-col gap-3">
        {status === 'answer-unavailable' && <Outage />}
        <p>{t('noticeWho', { name })}</p>
        <p>{t('noticeLimit')}</p>
        <StateNotice tone="warning">{t('noticeAsked')}</StateNotice>
      </div>
      <Footer>
        <PrimaryAction disabled={busy} onClick={() => onAnswer?.('confirm')}>
          {status === 'confirming' ? t('connecting') : t('connect')}
        </PrimaryAction>
        <QuietAction disabled={busy} onClick={() => onAnswer?.('decline')}>
          {status === 'declining' ? t('declining') : t('decline')}
        </QuietAction>
      </Footer>
    </>
  )
}

function Answered({ status, homeHref }: { status: 'connected' | 'declined'; homeHref: string }) {
  const t = useTranslations('pair')
  const heading = useFocusedHeading()
  const connected = status === 'connected'
  return (
    <>
      <ScreenHeading
        ref={heading}
        title={connected ? t('connectedTitle') : t('declinedTitle')}
        intro={connected ? t('connectedBody') : t('declinedBody')}
      />
      <Footer>
        <PrimaryAction href={homeHref}>{t('home')}</PrimaryAction>
      </Footer>
    </>
  )
}
