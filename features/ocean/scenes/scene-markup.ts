import { SCENE_SVG } from '@/features/ocean/scenes/scene-svg.generated'
import type { SceneName } from '@/features/ocean/services/islands'

const SLOT = /<g data-slot="(\d+)"/g
// Every id, and every reference to one: `id="x"`, `href="#x"`, `url(#x)`.
const IDS = / id="([^"]+)"| href="#([^"]+)"|url\(#([^)]+)\)/g

// The scene as inline SVG markup, from the repository's own artwork (trusted; nothing from a request goes in).
// Slots above `filled` stay in the markup, hidden by attribute, so the paint order never changes.
// `grownSlot` marks the piece that grows in. `uid` ends every id, so a scene shown twice on a page shares none.
export function sceneMarkup(scene: SceneName, { filled, uid, grownSlot = null }: { filled: number; uid: string; grownSlot?: number | null }): string {
  if (!/^[a-z0-9-]+$/.test(uid)) throw new Error('uid must be lowercase letters, digits and dashes')
  return SCENE_SVG[scene]
    .replace(IDS, (_, id?: string, href?: string, url?: string) =>
      id ? ` id="${id}-${uid}"` : href ? ` href="#${href}-${uid}"` : `url(#${url}-${uid})`,
    )
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
    .replace(SLOT, (_, n: string) => `<g data-slot="${n}"${Number(n) > filled ? ' display="none"' : ''}${Number(n) === grownSlot ? ' data-grow' : ''}`)
}
