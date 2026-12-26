import { CREATURES, SCENE_SPOTS, SCENE_SVG } from '@/features/ocean/scenes/scene-svg.generated'
import type { SceneName } from '@/features/ocean/services/islands'
import { treasureThumb, type TreasureId } from '@/features/ocean/services/treasures'
import { place, visitorsFor, type Visitor } from '@/features/ocean/services/visitors'

const SLOT = /<g data-slot="(\d+)"/g
const SPOT = /<!--spot:(\d+)-->/g
// Every id, and every reference to one: `id="x"`, `href="#x"`, `url(#x)`.
const IDS = / id="([^"]+)"| href="#([^"]+)"|url\(#([^)]+)\)/g

type Spot = (typeof SCENE_SPOTS)[SceneName][number]

// Clear sand of a full scene, so no treasure covers an earned piece. `[x, bottom]`, ordered so that the first few already spread out.
// prettier-ignore
const TREASURE_SPOTS: Record<SceneName, readonly (readonly [number, number])[]> = {
  'turtle-bay': [[612, 360], [44, 396], [324, 308], [456, 386], [204, 396], [352, 394], [124, 372], [404, 288], [248, 324], [400, 348], [300, 368], [520, 396], [256, 396], [404, 394], [592, 396], [368, 318], [160, 394], [80, 372], [236, 362], [292, 332]],
  'moonlit-passage': [[304, 348], [616, 376], [24, 384], [456, 396], [172, 392], [416, 328], [368, 394], [536, 392], [248, 396], [96, 396], [244, 332], [308, 396], [352, 338], [448, 354], [580, 396], [264, 364], [496, 396], [132, 380], [336, 370], [408, 396]],
  'peach-cove': [[396, 366], [36, 386], [592, 390], [220, 396], [284, 294], [492, 386], [128, 390], [312, 396], [544, 336], [284, 348], [452, 354], [240, 318], [348, 360], [436, 396], [536, 396], [268, 388], [320, 322], [80, 396], [176, 384], [368, 396]],
  'mint-gardens': [[24, 386], [596, 392], [304, 344], [440, 396], [172, 394], [228, 294], [252, 396], [360, 394], [516, 378], [100, 380], [148, 334], [396, 348], [304, 396], [448, 342], [212, 378], [556, 396], [480, 396], [400, 396], [132, 396], [68, 396]],
}

function treasureMarkup(id: TreasureId, [x, bottom]: readonly [number, number]): string {
  const shadow = `<ellipse cx="${x}" cy="${bottom - 1}" rx="15" ry="3" fill="#422265" opacity=".17"/>`
  return `<g data-treasure="${id}">${shadow}<image href="${treasureThumb(id)}" x="${x - 21}" y="${bottom - 42}" width="42" height="42"/></g>`
}

// One visitor at its spot, at the creature's own size. A swimmer's spot is its centre, a floor spot its bottom.
// A swimmer or glider faces the way it moves, so `--dir` follows the way it faces.
function visitorMarkup(spot: Spot, k: number, { piece, dir }: Visitor): string {
  const c = CREATURES[piece]
  const { x, bottom, swim } = place(spot, piece)
  const floor = spot.cls === 'floor'
  const origin = `${x}px ${floor ? bottom : bottom - c.h / 2}px${c.swim ? `;--dir:${dir};--swim:${swim}px` : ''}`
  const shadow = floor
    ? `<ellipse cx="${x}" cy="${+(bottom - c.w * 0.05).toFixed(2)}" rx="${+(c.w * 0.43).toFixed(2)}" ry="${+(c.w * 0.07).toFixed(2)}" fill="#422265" opacity=".17"/>`
    : ''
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
export function sceneMarkup(
  scene: SceneName,
  {
    filled,
    uid,
    seed,
    grownSlot = null,
    treasures = [],
  }: { filled: number; uid: string; seed: string; grownSlot?: number | null; treasures?: TreasureId[] },
): string {
  if (!/^[a-z0-9-]+$/.test(uid)) throw new Error('uid must be lowercase letters, digits and dashes')
  const visitors = visitorsFor(scene, seed)
  return SCENE_SVG[scene]
    .replace(SPOT, (_, k: string) => {
      const spot = SCENE_SPOTS[scene][Number(k)]!
      return spot.slot !== null && spot.slot > filled
        ? `<g data-slot="${spot.slot}"></g>`
        : visitorMarkup(spot, Number(k), visitors[Number(k)]!)
    })
    .replace(IDS, (_, id?: string, href?: string, url?: string) =>
      id ? ` id="${id}-${uid}"` : href ? ` href="#${href}-${uid}"` : `url(#${url}-${uid})`,
    )
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
    .replace(
      SLOT,
      (_, n: string) =>
        `<g data-slot="${n}"${Number(n) > filled ? ' display="none"' : ''}${Number(n) === grownSlot ? ' data-grow' : ''}`,
    )
    .replace(/<\/svg>\s*$/, (end) => {
      const spots = TREASURE_SPOTS[scene]
      // Nearer treasures paint over farther ones.
      const laid = treasures.slice(0, spots.length).map((id, i) => ({ id, spot: spots[i]! }))
      return (
        laid
          .sort((a, b) => a.spot[1] - b.spot[1])
          .map(({ id, spot }) => treasureMarkup(id, spot))
          .join('') + end
      )
    })
}
