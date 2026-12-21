'use client'

import { useRouter } from 'next/navigation'
import { saveLocaleAction } from '@/features/access/actions/member-mutation-actions'
import { LanguageSwitch, type LocaleCode } from '@/features/access/components/language-switch'
import { useAccessRedirect } from '@/features/access/components/use-access-redirect'

const LOCALES: readonly LocaleCode[] = ['en', 'vi']

export function LanguageScreen({ current, doneHref }: { current: LocaleCode; doneHref: string }) {
  const router = useRouter()
  const redirectOnLoss = useAccessRedirect()

  async function save(locale: LocaleCode) {
    const result = await saveLocaleAction(locale)
    if (result.success) router.refresh()
    else redirectOnLoss(result.error)
  }

  return <LanguageSwitch current={current} locales={LOCALES} doneHref={doneHref} onChange={save} />
}
