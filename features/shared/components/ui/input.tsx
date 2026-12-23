import * as React from 'react'

import { cn } from 'cn'

// shadcn's Input in Onda's look: a tall field with a heavy border. Focus comes from the global :focus-visible rule.
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-3.5 text-base disabled:bg-page',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
