import { CREATURES, SCENE_SPOTS, SCENE_SVG } from '@/features/ocean/scenes/scene-svg.generated'
import type { SceneName } from '@/features/ocean/services/islands'
import { visitorsFor, type Visitor } from '@/features/ocean/services/visitors'

const SLOT = /<g data-slot="(\d+)"/g
const SPOT = /<!--spot:(\d+)-->/g
// Every id, and every reference to one: `id="x"`, `href="#x"`, `url(#x)`.
const IDS = / id="([^"]+)"| href="#([^"]+)"|url\(#([^)]+)\)/g

type Spot = (typeof SCENE_SPOTS)[SceneName][number]
const between = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
const MARGIN = 4
// The chips sit over the top left of the picture: a swimmer that would reach under them swims just below.
const CHIPS = { right: 256, bottom: 86 }

// One visitor at its spot, at the creature's own size. A swimmer's spot is its centre, a floor spot its bottom.
// A swimmer or glider faces the way it moves, so `--dir` follows the way it faces.
function visitorMarkup(spot: Spot, k: number, { piece, dir }: Visitor): string {
  const c = CREATURES[piece]
  const x = between(spot.x, c.w / 2 + MARGIN, 640 - c.w / 2 - MARGIN)
  const floor = spot.cls === 'floor'
  const top = x - c.w / 2 < CHIPS.right ? CHIPS.bottom : MARGIN
  const bottom = floor ? spot.y : between(spot.y, top + c.h / 2, 400 - c.h / 2 - MARGIN) + c.h / 2
  const origin = `${x}px ${floor ? bottom : bottom - c.h / 2}px${c.swim ? `;--dir:${dir};--swim:${c.swim}px` : ''}`
  const shadow = floor ? `<ellipse cx="${x}" cy="${+(bottom - c.w * 0.05).toFixed(2)}" rx="${+(c.w * 0.43).toFixed(2)}" ry="${+(c.w * 0.07).toFixed(2)}" fill="#422265" opacity=".17"/>` : ''
  // Each spot gives its drawing ids of their own, so two spots never share one.
  const body = c.body.replace(/( id="|href="#|url\(#)/g, `$1v${k}-`)
  const drawing = `<g transform="translate(${x} ${bottom}) scale(${dir} 1)"><svg x="${-c.w / 2}" y="${-c.h}" width="${c.w}" height="${c.h}" ${c.attrs}>${body}</svg></g>`
  const id = `data-kind="${c.kind}" data-piece="${piece}"`
  const move = `<g data-move style="transform-origin:${origin}">${shadow}${drawing}</g>`
  return spot.slot === null
    ? `<g ${id} style="--s:${spot.s}">${move}</g>`
    : `<g data-slot="${spot.slot}" ${id} data-anchor="${x} ${bottom}" style="transform-origin:${x}px ${bottom}px;--s:${spot.s}">${move}</g>`
}

// The scene as inline SVG markup, from the repository's own artwork (trusted; nothing from a request goes in).
// Slots above `filled` stay in the markup, hidden by attribute, so the paint order never changes.
// `grownSlot` marks the piece that grows in. `uid` ends every id, so a scene shown twice on a page shares none.
// `seed` draws the day's visitors: the same seed, the same visitors. A hidden creature spot holds no drawing.
export function sceneMarkup(scene: SceneName, { filled, uid, seed, grownSlot = null }: { filled: number; uid: string; seed: string; grownSlot?: number | null }): string {
  if (!/^[a-z0-9-]+$/.test(uid)) throw new Error('uid must be lowercase letters, digits and dashes')
  const visitors = visitorsFor(scene, seed)
  return SCENE_SVG[scene]
    .replace(SPOT, (_, k: string) => {
      const spot = SCENE_SPOTS[scene][Number(k)]!
      return spot.slot !== null && spot.slot > filled ? `<g data-slot="${spot.slot}"></g>` : visitorMarkup(spot, Number(k), visitors[Number(k)]!)
    })
    .replace(IDS, (_, id?: string, href?: string, url?: string) =>
      id ? ` id="${id}-${uid}"` : href ? ` href="#${href}-${uid}"` : `url(#${url}-${uid})`,
    )
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
    .replace(SLOT, (_, n: string) => `<g data-slot="${n}"${Number(n) > filled ? ' display="none"' : ''}${Number(n) === grownSlot ? ' data-grow' : ''}`)
}
