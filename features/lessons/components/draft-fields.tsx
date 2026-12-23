'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'

// A counter shows once the text is within a fifth of its limit (E11-REQ-33). The field itself stops at the limit.
const NEAR = 0.8

// One labelled text field of the editor. `multiline` is a textarea. A blank value of a required field is marked after a failed save.
export function Field({
  label,
  value,
  onChange,
  max,
  multiline = false,
  invalid = false,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  max: number
  multiline?: boolean
  invalid?: boolean
  disabled?: boolean
}) {
  const t = useTranslations('draft')
  const id = useId()
  const near = value.length >= max * NEAR
  const shared = {
    id,
    value,
    maxLength: max,
    readOnly: disabled,
    'aria-invalid': invalid || undefined,
    'aria-describedby': near ? `${id}-count` : undefined,
    className: `w-full rounded-lg border-2 bg-surface px-3 py-2 text-base read-only:bg-page ${invalid ? 'border-error-ink' : 'border-line'}`,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  }
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {multiline ? <textarea rows={2} {...shared} /> : <input type="text" {...shared} />}
      {near && (
        <p id={`${id}-count`} className={`text-sm ${value.length >= max ? 'font-bold text-error-ink' : 'text-muted'}`}>
          {t('count', { n: value.length, max })}
        </p>
      )}
    </div>
  )
}

// A small text control of the editor, at least 44 px high.
export function MiniButton({
  label,
  children,
  onClick,
  disabled = false,
  danger = false,
}: {
  label: string
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-sm font-bold disabled:text-disabled-ink ${danger ? 'text-error-ink' : 'text-primary'}`}
    >
      {children}
    </button>
  )
}

// The text list of a slide: points or steps. It shows its limit when the author reaches it.
export function ListFields({
  label,
  items,
  onChange,
  min,
  max,
  itemMax = 140,
  invalid,
  disabled,
}: {
  label: (n: number) => string
  items: string[]
  onChange: (items: string[]) => void
  min: number
  max: number
  itemMax?: number
  invalid: (i: number) => boolean
  disabled: boolean
}) {
  const t = useTranslations('draft')
  return (
    <div className="flex flex-col gap-2">
      {items.map((item, i) => (
        // react-doctor-disable-next-line react-doctor/no-array-index-as-key -- the field is controlled and its text changes as the member types, so the place is the identity
        <div key={i} className="flex items-end gap-1">
          <div className="flex-1">
            <Field
              label={label(i + 1)}
              value={item}
              max={itemMax}
              invalid={invalid(i)}
              disabled={disabled}
              onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))}
            />
          </div>
          {items.length > min && !disabled && (
            <MiniButton
              label={t('removeItem', { name: label(i + 1) })}
              danger
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              {t('remove')}
            </MiniButton>
          )}
        </div>
      ))}
      {!disabled &&
        (items.length < max ? (
          <MiniButton label={t('addItem', { name: label(items.length + 1) })} onClick={() => onChange([...items, ''])}>
            {t('add')}
          </MiniButton>
        ) : (
          <p className="text-sm text-muted">{t('limitItems', { max })}</p>
        ))}
    </div>
  )
}
