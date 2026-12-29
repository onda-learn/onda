'use client'
import { useFormatter, useTranslations } from 'next-intl'
import { Treasure as Chest } from '@/features/ocean/components/treasure'
import { QuietAction } from '@/features/shared/components/actions'
import type { TreasureId } from '@/features/ocean/services/treasures'
import type { StateOf } from '../screens'

export function Treasure({
  initial,
  title,
  count,
  children,
  item,
}: {
  item: TreasureId
  initial: StateOf<'course-treasure'>
  title: string
  count: number
  children: React.ReactNode
}) {
  const t = useTranslations('courseTreasure')
  const format = useFormatter()
  return (
    <Chest
      initial={initial === 'long' ? 'revealed' : initial}
      title={initial === 'long' ? t('long') : title}
      count={count}
      item={item}
      earned={format.dateTime(new Date('2026-12-25T12:00:00Z'), { dateStyle: 'medium', timeZone: 'UTC' })}
      openAction={async () => ({ success: true, data: item })}
      collectionHref="/studio/ocean?state=collection"
      quizHref="/studio/course-quiz"
      replay={<QuietAction href={'/studio/course-treasure?state=opening&item=' + item}>{t('replay')}</QuietAction>}
    >
      {children}
    </Chest>
  )
}
