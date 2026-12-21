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
}) {
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = [error && errorId, hint && hintId].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-support font-bold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        disabled={disabled}
        aria-invalid={invalid || error ? true : undefined}
        aria-describedby={described || undefined}
        className="min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-3.5 text-base disabled:bg-page"
      />
      {error && (
        <p id={errorId} role="alert" className="rounded-md bg-error px-3 py-2 text-support font-bold text-error-ink">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-support text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
