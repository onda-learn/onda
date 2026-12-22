import { useSyncExternalStore } from 'react'

const subscribe = (notify: () => void) => {
  const vv = window.visualViewport
  vv?.addEventListener('resize', notify)
  vv?.addEventListener('scroll', notify)
  return () => {
    vv?.removeEventListener('resize', notify)
    vv?.removeEventListener('scroll', notify)
  }
}

// The snapshot is a string so that React sees an unchanged viewport as the same value.
const snapshot = () => {
  const vv = window.visualViewport
  return vv ? `${vv.height}|${vv.offsetTop}` : ''
}

// The part of the screen the on-screen keyboard leaves free. A full-screen dialog sized to it keeps the composer above the keyboard.
// Null where the browser has no visual viewport, so the dialog falls back to the layout viewport.
export function useVisualViewport(): { height: number; top: number } | null {
  const raw = useSyncExternalStore(subscribe, snapshot, () => '')
  if (!raw) return null
  const [height, top] = raw.split('|').map(Number)
  return { height: height!, top: top! }
}
