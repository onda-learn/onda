import { Input } from '@/features/shared/components/ui/input'
import { Label } from '@/features/shared/components/ui/label'

export function TextField({
  label,
  name,
  type = 'text',
  hint,
  error,
  autoComplete,
  defaultValue,
  disabled,
  invalid,
  inputMode,
  autoFocus,
}: {
  label: string
  name: string
  type?: 'text' | 'email' | 'password'
  hint?: string
  // A validation message for this field. It sits beside the input and the input points to it.
  error?: string
  autoComplete?: string
  defaultValue?: string
  disabled?: boolean
  invalid?: boolean
  inputMode?: 'numeric'
  // Moves focus here when the field appears, for a step the member just reached.
  autoFocus?: boolean
}) {
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = [error && errorId, hint && hintId].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        inputMode={inputMode}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={invalid || error ? true : undefined}
        aria-describedby={described || undefined}
      />
      {error && (
        <p id={errorId} role="alert" className="rounded-md bg-error px-3 py-2 text-sm font-bold text-error-ink">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
