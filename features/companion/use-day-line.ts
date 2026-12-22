'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { dayLineWith } from '@/features/companion/day-line'

export function useDayLine(timeZone: string) {
  const t = useTranslations('companion')
  const format = useFormatter()
  return dayLineWith({ t, format }, timeZone)
}
