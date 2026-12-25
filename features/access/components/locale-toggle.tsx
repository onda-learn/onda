'use client'

import { useTranslations } from 'next-intl'
import type { LocaleCode } from '@/features/access/components/language-switch'

const CODES: readonly LocaleCode[] = ['vi', 'en']

// The signed-out language choice: quieter than the member's Language screen, so it never competes with the main action.
export function LocaleToggle({ current, onChange }: { current: string; onChange?: (locale: LocaleCode) => void }) {
  const t = useTranslations('language')
  return (
    <div role="group" aria-label={t('title')} className="flex justify-center gap-2">
      {CODES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === current}
          onClick={() => onChange?.(code)}
          className={`min-h-11 px-3 text-sm ${code === current ? 'font-bold underline underline-offset-4' : 'text-muted'}`}
        >
          {t(code)}
        </button>
      ))}
    </div>
  )
}
