type Tone = 'info' | 'success' | 'warning' | 'error'

const TONES: Record<Tone, string> = {
  info: 'bg-hint text-ink',
  success: 'bg-success text-success-ink',
  warning: 'bg-retry text-retry-ink',
  error: 'bg-error text-error-ink',
}

// Words carry the meaning; color only supports them. Changes are announced.
export function StateNotice({
  tone = 'info',
  title,
  children,
  alert = false,
}: {
  tone?: Tone
  title?: string
  children?: React.ReactNode
  alert?: boolean
}) {
  return (
    <div
      role={alert ? 'alert' : 'status'}
      aria-live={alert ? 'assertive' : 'polite'}
      className={`rounded-lg px-4 py-3.5 text-base leading-snug ${TONES[tone]}`}
    >
      {title && <p className="text-action font-bold">{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  )
}
