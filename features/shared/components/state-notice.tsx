type Tone = 'info' | 'success' | 'warning' | 'error'

const TONES: Record<Tone, string> = {
  info: 'bg-wash text-[#393b71]',
  success: 'bg-[#ddf9f0] text-[#07594e]',
  warning: 'bg-[#fff3d9] text-[#784413]',
  error: 'bg-[#fdecec] text-[#7a1f1f]',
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
      className={`rounded-[18px] px-4 py-3.5 text-[15px] leading-snug ${TONES[tone]}`}
    >
      {title && <p className="text-[17px] font-bold">{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  )
}
