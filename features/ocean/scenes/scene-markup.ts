import { SCENE_SVG } from '@/features/ocean/scenes/scene-svg.generated'
import type { SceneName } from '@/features/ocean/services/islands'

const SLOT = /<g data-slot="(\d+)" data-kind="(\w+)" data-anchor="(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)">/g

// The scene as inline SVG markup, from the repository's own artwork (trusted; nothing from a request goes in).
// Slots above `filled` stay in the markup, hidden by attribute, so the paint order never changes. Each slot gets
// its anchor as the CSS transform origin and its number as `--s`, so the sway can be offset per coral.
// `grownSlot` marks the coral that grows in. `uid` makes the gradient id unique when a scene shows twice on a page.
export function sceneMarkup(scene: SceneName, { filled, uid, grownSlot = null }: { filled: number; uid: string; grownSlot?: number | null }): string {
  if (!/^[a-z0-9-]+$/.test(uid)) throw new Error('uid must be lowercase letters, digits and dashes')
  return SCENE_SVG[scene]
    .replaceAll(`sea-${scene}`, `sea-${scene}-${uid}`)
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
    .replace(
      SLOT,
      (_, n: string, kind: string, x: string, y: string) =>
        `<g data-slot="${n}" data-kind="${kind}" data-anchor="${x} ${y}"${Number(n) > filled ? ' display="none"' : ''}${Number(n) === grownSlot ? ' data-grow' : ''} style="transform-origin:${x}px ${y}px;--s:${n}">`,
    )
}
