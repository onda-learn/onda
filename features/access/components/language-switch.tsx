'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Footer, PrimaryAction } from '@/features/shared/components/actions'
import { ScreenHeading } from '@/features/shared/components/screen-heading'

export type LocaleCode = 'en' | 'vi'

// Saving the choice to the member's account arrives with the story that wires this view.
export function LanguageSwitch({
  current,
  locales,
  doneHref,
  onChange,
}: {
  current: LocaleCode
  locales: readonly LocaleCode[]
  doneHref: string
  onChange?: (locale: LocaleCode) => void
}) {
  const t = useTranslations('language')
  // react-doctor-disable-next-line react-doctor/no-derived-useState -- the saved language is only where the choice starts
  const [selected, setSelected] = useState(current)
  return (
    <>
      <ScreenHeading title={t('title')} />
      <div role="group" aria-label={t('title')} className="flex flex-col gap-3">
        {locales.map((code) => {
          const on = code === selected
          return (
            <button
              key={code}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setSelected(code)
                onChange?.(code)
              }}
              className={`flex min-h-14 w-full items-center gap-3 rounded-lg border-2 px-4 text-left font-semibold ${on ? 'border-selected-line bg-selected shadow-[0_3px_var(--color-selected-lip)]' : 'border-line bg-surface shadow-[0_3px_var(--color-lip)]'}`}
            >
              <span
                aria-hidden
                className={`grid size-6 place-items-center rounded-full border-2 ${on ? 'border-primary bg-primary text-white' : 'border-line'}`}
              >
                {on && '✓'}
              </span>
              {t(code)}
            </button>
          )
        })}
      </div>
      <Footer>
        <PrimaryAction href={doneHref}>{t('done')}</PrimaryAction>
      </Footer>
    </>
  )
}
