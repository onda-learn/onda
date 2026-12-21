type ActionProps = {
  children: React.ReactNode
  href?: string
  disabled?: boolean
  onClick?: () => void
  submit?: boolean
}

const PRIMARY =
  'flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-action px-4 text-[17px] font-bold text-white shadow-[0_5px_var(--color-action-deep)] disabled:bg-[#e8ebf7] disabled:text-[#5c6486] disabled:shadow-[0_4px_#d4d9eb] motion-safe:active:translate-y-0.5'
const QUIET = 'inline-flex min-h-11 items-center justify-center px-2 text-sm font-bold text-action'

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
