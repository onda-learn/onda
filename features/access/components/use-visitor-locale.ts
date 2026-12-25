'use client'

import { useRouter } from 'next/navigation'
import { setVisitorLocaleAction } from '@/features/access/actions/member-mutation-actions'
import type { Locale } from '@/server/i18n/resolve-locale'

export function useVisitorLocale(): (locale: Locale) => void {
  const router = useRouter()
  return async (locale) => {
    await setVisitorLocaleAction(locale)
    router.refresh()
  }
}
