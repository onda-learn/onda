import * as React from 'react'

import { cn } from 'cn'

// shadcn's Progress shape without the Radix primitive: every bar in Onda is decorative (`aria-hidden`) with its count in text beside it,
// so the primitive's role and values would only add client JavaScript. Use the `Progress` primitive of `radix-ui` if a bar ever carries meaning alone.
// The caller sets the track and fill colours: the learner screens and the course map use different ones.
function Progress({
  className,
  indicatorClassName,
  value,
  ...props
}: React.ComponentProps<'div'> & { indicatorClassName?: string; value?: number }) {
  return (
    <div data-slot="progress" className={cn('relative overflow-hidden rounded-full', className)} {...props}>
      <div
        data-slot="progress-indicator"
        className={cn('size-full rounded-full bg-primary', indicatorClassName)}
        style={{ transform: `translateX(-${100 - (value ?? 0)}%)` }}
      />
    </div>
  )
}

export { Progress }
