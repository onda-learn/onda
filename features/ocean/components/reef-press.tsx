'use client'

import { useState } from 'react'

type Bubble = { id: number; x: number; y: number; size: number; drift: number; delay: number }

let nextId = 0

// Wraps the reef picture. A press lifts a few bubbles from the pressed spot (E06-REQ-08.4). Purely decorative:
// no role, no focus, no announcement. The picture beneath takes no pointer, so only this wrapper hears the press.
// Under reduced motion nothing is drawn.
export function ReefPress({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const [bubbles, setBubbles] = useState<Bubble[]>([])

  function burst(e: React.PointerEvent<HTMLDivElement>) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = e.currentTarget.getBoundingClientRect()
    const made = Array.from({ length: 6 }, (_, i): Bubble => ({
      id: nextId++,
      x: e.clientX - box.left + (i - 2.5) * 9,
      y: e.clientY - box.top + (i % 2) * 8,
      size: 6 + Math.round(Math.random() * 8),
      drift: Math.round((Math.random() - 0.5) * 36),
      delay: i * 60,
    }))
    setBubbles((current) => [...current, ...made])
    setTimeout(() => setBubbles((current) => current.filter((b) => !made.some((m) => m.id === b.id))), 2000)
  }

  return (
    <div data-reef-press onPointerDown={burst} className={`relative select-none ${className}`}>
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {bubbles.map((b) => (
          <span
            key={b.id}
            data-burst
            className="pointer-events-none absolute animate-bubble-burst rounded-full border border-white/80 bg-white/30"
            style={
              {
                left: b.x - b.size / 2,
                top: b.y - b.size / 2,
                width: b.size,
                height: b.size,
                animationDelay: `${b.delay}ms`,
                '--drift': `${b.drift}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
    </div>
  )
}
