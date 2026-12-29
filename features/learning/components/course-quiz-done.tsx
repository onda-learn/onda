'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { ChestLink } from '@/features/ocean/components/chest-link'
import { Footer, PrimaryAction, QuietAction } from '@/features/shared/components/actions'
import { Mascot } from '@/features/shared/components/mascot'
import { StateNotice } from '@/features/shared/components/state-notice'
import { Button } from '@/features/shared/components/ui/button'

// After the last question. The quiz is optional and has no score or pass mark, so the screen reports neither.
// An unopened chest of the course takes the lead.
export function CourseQuizDone({
  mapHref,
  againHref,
  chestHref = null,
}: {
  mapHref: string
  againHref: string
  chestHref?: string | null
}) {
  const t = useTranslations('courseQuiz')
  const chest = useTranslations('courseTreasure')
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
        {chestHref ? (
          <Button asChild>
            <ChestLink href={chestHref}>{chest('open')}</ChestLink>
          </Button>
        ) : (
          <PrimaryAction href={mapHref}>{t('toMap')}</PrimaryAction>
        )}
        <div className="mt-1.5 flex flex-wrap justify-center gap-x-3">
          {chestHref && <QuietAction href={mapHref}>{t('toMap')}</QuietAction>}
          <QuietAction href={againHref}>{t('again')}</QuietAction>
        </div>
      </Footer>
    </>
  )
}
