'use client'

import { useEffect, useId, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { OFF } from '@/features/learning/captions'

// A language by its own name, so a learner finds theirs whatever the interface language is.
function nameOf(tag: string) {
  try {
    return new Intl.DisplayNames([tag], { type: 'language' }).of(tag) ?? tag
  } catch {
    return tag
  }
}

// What the video is saying, under the player, so it never covers the player's own controls.
// It is plain text and no live region: a screen reader would otherwise talk over the video.
// The height is fixed at four lines, so nothing below moves while passages change. A longer passage scrolls inside.
export function LessonCaptions({
  languages,
  language,
  text,
  onChoose,
}: {
  languages: string[]
  language: string | null
  text?: string
  onChoose: (choice: string) => void
}) {
  const t = useTranslations('lesson')
  const id = useId()
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (area.current) area.current.scrollTop = 0
  }, [text])
  return (
    <div className="mt-3 flex flex-col items-center gap-2">
      {language && (
        <div ref={area} role="group" aria-label={t('captions')} tabIndex={0} className="h-24 w-full overflow-y-auto">
          <p lang={language} className="mx-auto max-w-prose text-center text-base font-semibold wrap-anywhere text-ink">
            {text}
          </p>
        </div>
      )}
      <div className="flex max-w-full items-center gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {t('captions')}
        </label>
        <select
          id={id}
          value={language ?? OFF}
          onChange={(e) => onChoose(e.target.value)}
          className="min-h-11 min-w-0 rounded-md border-2 border-line bg-surface px-2 text-base text-ink"
        >
          <option value={OFF}>{t('captionsOff')}</option>
          {languages.map((tag) => (
            <option key={tag} value={tag} lang={tag}>
              {nameOf(tag)}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
