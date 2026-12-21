import * as React from 'react'
import { Slot } from 'radix-ui'

import { cn } from 'cn'

// shadcn's Card surface in Onda's look: a rounded white card. The caller adds the border, padding and lip. `asChild` keeps a landmark such as <section>.
function Card({ className, asChild = false, ...props }: React.ComponentProps<'div'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'div'
  return <Comp data-slot="card" className={cn('rounded-xl bg-surface text-ink', className)} {...props} />
}

export { Card }
