'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { MayControl } from '@/features/companion/components/may-control'
import { MayHomeDialog } from '@/features/companion/components/may-home-dialog'
import { homeItems } from '@/features/companion/conversation'

const opening = homeItems([], { declined: () => '' })

// Keep the dialog mounted so an unsent message survives a close, as it does in HomeMay.
export function MockHomeMay({
  defaultOpen = false,
  skip = false,
  items = opening,
  status = 'idle',
  returnTo = 'home',
  ...dialog
}: Partial<
  Pick<
    ComponentProps<typeof MayHomeDialog>,
    'defaultOpen' | 'skip' | 'items' | 'status' | 'returnTo' | 'initialDraft' | 'older'
  >
>) {
  const control = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(defaultOpen)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (dismissed && !open) control.current?.focus()
  }, [dismissed, open])

  return (
    <>
      <MayControl ref={control} onClick={() => setOpen(true)} />
      <MayHomeDialog
        {...dialog}
        items={items}
        status={status}
        returnTo={returnTo}
        skip={skip && !dismissed}
        open={open}
        onOpenChange={(next) => {
          if (!next) setDismissed(true)
          setOpen(next)
        }}
      />
    </>
  )
}
