'use client'

import { useEffect, useRef } from 'react'

// Brings the current stop to the middle of the screen when the map opens.
// `instant` keeps it free of animation, so reduced motion needs no special case.
export function ScrollToHere() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [])
  return <span ref={ref} aria-hidden className="pointer-events-none absolute inset-0" />
}
