'use client'

import { useTranslations } from 'next-intl'
import { Field, ListFields } from '@/features/lessons/components/draft-fields'
import type { Slide } from '@/server/lessons/lesson-content'

type Text = Record<string, unknown>

// Every field of one slide, by its layout (E11-REQ-30). `bad` says whether the server would refuse a field, by its path in the slide.
export function SlideFields({
  slide,
  n,
  onChange,
  bad,
  disabled,
  image,
}: {
  slide: Slide
  n: number
  onChange: (slide: Slide) => void
  bad: (path: string) => boolean
  disabled: boolean
  image?: React.ReactNode
}) {
  const t = useTranslations('draft')
  const name = (field: string) => t('slideField', { n, field })
  const set = (patch: Text) => onChange({ ...slide, ...patch } as Slide)
  const str = (key: string) => ((slide as Text)[key] as string | undefined) ?? ''
  const text = (key: string, label: string, max: number, multiline = false) => (
    <Field
      label={name(label)}
      value={str(key)}
      max={max}
      multiline={multiline}
      invalid={bad(key)}
      disabled={disabled}
      onChange={(v) => set({ [key]: v })}
    />
  )
  const list = (key: 'points' | 'steps', min: number, max: number) => (
    <ListFields
      label={(i) => name(`${key === 'points' ? t('point') : t('step')} ${i}`)}
      items={(slide as unknown as Record<string, string[]>)[key]!}
      min={min}
      max={max}
      invalid={(i) => bad(`${key}.${i}`)}
      disabled={disabled}
      onChange={(items) => set({ [key]: items })}
    />
  )
  const side = (key: 'left' | 'right', label: string) => {
    const value = (slide as unknown as Record<string, { label: string; points: string[] }>)[key]!
    const put = (patch: Partial<typeof value>) => set({ [key]: { ...value, ...patch } })
    return (
      <div className="flex flex-col gap-2 rounded-lg bg-tile p-3">
        <Field
          label={name(`${label}: ${t('sideLabel')}`)}
          value={value.label}
          max={40}
          invalid={bad(`${key}.label`)}
          disabled={disabled}
          onChange={(v) => put({ label: v })}
        />
        <ListFields
          label={(i) => name(`${label}: ${t('point')} ${i}`)}
          items={value.points}
          min={1}
          max={4}
          invalid={(i) => bad(`${key}.points.${i}`)}
          disabled={disabled}
          onChange={(points) => put({ points })}
        />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {slide.layout === 'title' && (
        <>
          {text('title', t('fieldTitle'), 80)}
          {text('subtitle', t('fieldSubtitle'), 160)}
        </>
      )}
      {slide.layout === 'points' && (
        <>
          {text('title', t('fieldTitle'), 80)}
          {list('points', 1, 5)}
        </>
      )}
      {slide.layout === 'steps' && (
        <>
          {text('title', t('fieldTitle'), 80)}
          {list('steps', 2, 5)}
        </>
      )}
      {slide.layout === 'comparison' && (
        <>
          {text('title', t('fieldTitle'), 80)}
          {side('left', t('left'))}
          {side('right', t('right'))}
        </>
      )}
      {slide.layout === 'quote' && (
        <>
          {text('quote', t('fieldQuote'), 280, true)}
          {text('attribution', t('fieldAttribution'), 80)}
        </>
      )}
      {slide.layout === 'image' && (
        <>
          {text('title', t('fieldTitle'), 80)}
          {text('caption', t('fieldCaption'), 140)}
        </>
      )}
      {image}
    </div>
  )
}
