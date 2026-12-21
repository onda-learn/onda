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
  const [selected, setSelected] = useState(current)
  return (
    <>
      <ScreenHeading title={t('title')} intro={t('intro')} />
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
              className={`flex min-h-14 w-full items-center gap-3 rounded-[18px] border-2 px-4 text-left font-semibold ${on ? 'border-[#7061ee] bg-wash shadow-[0_3px_#b8adff]' : 'border-line bg-white shadow-[0_3px_#e9edf5]'}`}
            >
              <span aria-hidden className={`grid size-6 place-items-center rounded-full border-2 ${on ? 'border-action bg-action text-white' : 'border-line'}`}>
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
