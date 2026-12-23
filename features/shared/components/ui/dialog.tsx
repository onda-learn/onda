'use client'

import * as React from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'

import { cn } from 'cn'

// shadcn's Dialog, without its close icon, header and animation: the caller lays out the content. Stacking is the primitive's own.
const Dialog = DialogPrimitive.Root
const DialogClose = DialogPrimitive.Close
const DialogTrigger = DialogPrimitive.Trigger
const DialogTitle = DialogPrimitive.Title

function DialogContent({ className, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="fixed inset-0 z-50 bg-[#060627]/75 backdrop-blur-sm"
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        // No description: the content is a card whose title names it.
        aria-describedby={undefined}
        className={cn(
          'fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(420px,94vw)] max-w-[calc(100%-6px-2em)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl text-ink',
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger }
