'use client'

import { useEffect, useRef, useState } from 'react'
import { pointAlong, type Point } from '@/features/learning/map-layout'

// Moves a marker along the path from the stop the member just finished to the current stop, once (E05-REQ-08).
// `fromId` is the validated origin (`travelOrigin`) or null. The URL's `from` is dropped at once, so a reload stands still.
// Reduced motion skips the move. `traveling` is true until the marker arrives, and the caller keeps its resting marker hidden meanwhile.
export function useMarkerTravel(points: Point[], fromId: string | null) {
  const marker = useRef<HTMLLIElement>(null)
  const [traveling, setTraveling] = useState(fromId !== null)
  useEffect(() => {
    if (fromId === null) return
    const url = new URL(location.href)
    url.searchParams.delete('from')
    history.replaceState(null, '', url)
    const el = marker.current
    const a = points.findIndex((p) => p.kind === 'stop' && p.stop.lessonId === fromId)
    const b = points.findIndex((p) => p.kind === 'stop' && p.stop.state === 'current')
    let frame: number
    if (!el || a < 0 || b <= a || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      frame = requestAnimationFrame(() => setTraveling(false))
      return () => cancelAnimationFrame(frame)
    }
    const duration = Math.min(3000, Math.max(1000, 700 * (b - a)))
    const start = performance.now()
    const step = (now: number) => {
      const u = Math.min(1, (now - start) / duration)
      const at = pointAlong(points, a + (b - a) * (0.5 - 0.5 * Math.cos(u * Math.PI)))
      el.style.left = `${at.left}%`
      el.style.bottom = `${at.bottom}px`
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      if (u < 1) frame = requestAnimationFrame(step)
      else setTraveling(false)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
    // Once, on arrival: the map's points do not change while the marker moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return { marker, traveling }
}
