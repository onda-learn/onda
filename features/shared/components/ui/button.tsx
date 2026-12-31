import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'

import { cn } from 'cn'

// shadcn's Button, with Onda's look: the chunky violet primary, the soft violet secondary and the quiet text action. Focus comes from the global :focus-visible rule.
const buttonVariants = cva('items-center justify-center font-bold', {
  variants: {
    variant: {
      default:
        'rounded-md bg-primary text-primary-foreground shadow-[0_5px_var(--color-primary-edge)] disabled:bg-disabled disabled:text-disabled-ink disabled:shadow-[0_4px_var(--color-disabled-lip)] motion-safe:active:translate-y-0.5',
      secondary:
        'rounded-md bg-secondary text-secondary-foreground shadow-[0_4px_var(--color-selected-lip)] motion-safe:active:translate-y-0.5',
      quiet: 'text-primary',
    },
    size: {
      default: 'flex min-h-[54px] w-full px-4 text-base',
      compact: 'inline-flex min-h-11 min-w-11 px-2 text-sm',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
}

export { Button }
