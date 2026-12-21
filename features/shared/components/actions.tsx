type ActionProps = {
  children: React.ReactNode
  href?: string
  disabled?: boolean
  onClick?: () => void
  submit?: boolean
  // The id of text that adds to the action's name, such as the lesson it opens.
  describedBy?: string
}

const PRIMARY =
  'flex min-h-[54px] w-full items-center justify-center rounded-md bg-primary px-4 text-base font-bold text-white shadow-[0_5px_var(--color-primary-edge)] disabled:bg-disabled disabled:text-disabled-ink disabled:shadow-[0_4px_var(--color-disabled-lip)] motion-safe:active:translate-y-0.5'
const QUIET = 'inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm font-bold text-primary'

function Action({ className, href, children, disabled, onClick, submit, describedBy }: ActionProps & { className: string }) {
  if (href) {
    return (
      <a href={href} className={className} aria-describedby={describedBy}>
        {children}
      </a>
    )
  }
  return (
    <button type={submit ? 'submit' : 'button'} className={className} disabled={disabled} onClick={onClick} aria-describedby={describedBy}>
      {children}
    </button>
  )
}

// One prominent action per view.
export const PrimaryAction = (p: ActionProps) => <Action {...p} className={PRIMARY} />

// The quieter exit or side action.
export const QuietAction = (p: ActionProps) => <Action {...p} className={QUIET} />

// The shell pads its bottom edge by this much (screen-shell.tsx). A pinned footer takes that padding over.
const PIN =
  'sticky bottom-0 z-10 -mb-[max(1.25rem,env(safe-area-inset-bottom))] bg-surface pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_8px_-4px_var(--color-surface)]'

// Settles the actions at the bottom of the column. `pinned` also keeps them on screen while long content scrolls beneath.
export function Footer({ children, pinned = false }: { children: React.ReactNode; pinned?: boolean }) {
  return <div className={`mt-auto flex flex-col items-stretch gap-1 wide:*:mx-auto wide:*:w-full wide:*:max-w-md ${pinned ? PIN : 'pt-5'}`}>{children}</div>
}
