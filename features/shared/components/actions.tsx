import { Button } from '@/features/shared/components/ui/button'

type ActionProps = {
  children: React.ReactNode
  href?: string
  disabled?: boolean
  onClick?: () => void
  submit?: boolean
  // The id of text that adds to the action's name, such as the lesson it opens.
  describedBy?: string
}

function Action({
  variant,
  size,
  href,
  children,
  disabled,
  onClick,
  submit,
  describedBy,
}: ActionProps & Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
  if (href) {
    return (
      <Button asChild variant={variant} size={size}>
        <a href={href} aria-describedby={describedBy}>
          {children}
        </a>
      </Button>
    )
  }
  return (
    <Button
      type={submit ? 'submit' : 'button'}
      variant={variant}
      size={size}
      disabled={disabled}
      onClick={onClick}
      aria-describedby={describedBy}
    >
      {children}
    </Button>
  )
}

// One prominent action per view.
export const PrimaryAction = (p: ActionProps) => <Action {...p} />

// A second destination that must stay easy to find beside the primary action.
export const SecondaryAction = (p: ActionProps) => <Action {...p} variant="secondary" />

// The quieter exit or side action.
export const QuietAction = (p: ActionProps) => <Action {...p} variant="quiet" size="compact" />

// The shell pads its bottom edge by this much (screen-shell.tsx). A pinned footer takes that padding over.
const PIN =
  'sticky bottom-0 z-10 -mb-[max(1.25rem,env(safe-area-inset-bottom))] bg-surface pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_8px_-4px_var(--color-surface)]'

// The same from 600 px of height. On a shorter screen the actions follow the content.
const PIN_TALL =
  'pt-5 [@media(min-height:600px)]:sticky [@media(min-height:600px)]:bottom-0 [@media(min-height:600px)]:z-10 [@media(min-height:600px)]:-mb-[max(1.25rem,env(safe-area-inset-bottom))] [@media(min-height:600px)]:bg-surface [@media(min-height:600px)]:pb-[max(1.25rem,env(safe-area-inset-bottom))] [@media(min-height:600px)]:pt-3 [@media(min-height:600px)]:shadow-[0_-8px_8px_-4px_var(--color-surface)]'

// Settles the actions at the bottom of the column. `pinned` also keeps them on screen while long content scrolls beneath.
// `tall` pins them only where the screen has the height for a tall footer.
export function Footer({ children, pinned = false }: { children: React.ReactNode; pinned?: boolean | 'tall' }) {
  return (
    <div
      className={`mt-auto flex flex-col items-stretch gap-1 wide:*:mx-auto wide:*:w-full wide:*:max-w-md ${pinned === 'tall' ? PIN_TALL : pinned ? PIN : 'pt-5'}`}
    >
      {children}
    </div>
  )
}
