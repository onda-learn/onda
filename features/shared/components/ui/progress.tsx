'use client'

import * as React from 'react'
import * as ProgressPrimitive from '@radix-ui/react-progress'

import { cn } from '@/features/shared/utils'

// shadcn's Progress. The caller sets the track and fill colours: the learner screens and the course map use different ones.
function Progress({ className, indicatorClassName, value, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root> & { indicatorClassName?: string }) {
  return (
    <ProgressPrimitive.Root data-slot="progress" value={value} className={cn('relative overflow-hidden rounded-full', className)} {...props}>
      <ProgressPrimitive.Indicator data-slot="progress-indicator" className={cn('size-full rounded-full bg-primary', indicatorClassName)} style={{ transform: `translateX(-${100 - (value ?? 0)}%)` }} />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
