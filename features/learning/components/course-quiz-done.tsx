'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { StateNotice } from '@/features/shared/components/state-notice'

// After the last question. The quiz is optional and has no score or pass mark, so the screen reports neither.
export function CourseQuizDone({ mapHref, againHref }: { mapHref: string; againHref: string }) {
  const t = useTranslations('courseQuiz')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  return (
    <>
      <Mascot size={88} />
      <h1 ref={heading} tabIndex={-1} className="mb-section text-xl font-extrabold outline-none">
        {t('doneTitle')}
      </h1>
      <StateNotice tone="success">{t('doneBody')}</StateNotice>
      <Footer>
        <PrimaryAction href={mapHref}>{t('toMap')}</PrimaryAction>
        <QuietAction href={againHref}>{t('again')}</QuietAction>
      </Footer>
    </>
  )
}
