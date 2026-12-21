type ActionProps = {
  children: React.ReactNode
  href?: string
  disabled?: boolean
  onClick?: () => void
  submit?: boolean
}

const PRIMARY =
  'flex min-h-[54px] w-full items-center justify-center rounded-md bg-primary px-4 text-action font-bold text-white shadow-[0_5px_var(--color-primary-edge)] disabled:bg-disabled disabled:text-disabled-ink disabled:shadow-[0_4px_var(--color-disabled-lip)] motion-safe:active:translate-y-0.5'
const QUIET = 'inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-support font-bold text-primary'

function Action({ className, href, children, disabled, onClick, submit }: ActionProps & { className: string }) {
  if (href) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    )
  }
  return (
    <button type={submit ? 'submit' : 'button'} className={className} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

// One prominent action per view.
export const PrimaryAction = (p: ActionProps) => <Action {...p} className={PRIMARY} />

// The quieter exit or side action.
export const QuietAction = (p: ActionProps) => <Action {...p} className={QUIET} />

// Pins the actions to the bottom of the column.
export function Footer({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto flex flex-col items-stretch gap-1 pt-5">{children}</div>
}
