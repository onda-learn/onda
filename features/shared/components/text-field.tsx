export function TextField({
  label,
  name,
  type = 'text',
  hint,
  autoComplete,
  defaultValue,
  disabled,
  invalid,
}: {
  label: string
  name: string
  type?: 'text' | 'email' | 'password'
  hint?: string
  autoComplete?: string
  defaultValue?: string
  disabled?: boolean
  invalid?: boolean
}) {
  const hintId = `${name}-hint`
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
        aria-invalid={invalid || undefined}
        aria-describedby={hint ? hintId : undefined}
        className="min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-3.5 text-base disabled:bg-page"
      />
      {hint && (
        <p id={hintId} className="text-support text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
